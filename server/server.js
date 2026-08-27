const express = require('express');
const http = require('http');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { createClient } = require('@supabase/supabase-js');
const { Server } = require('socket.io');
const cron = require('node-cron');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Allow CORS for all development ports
app.use(cors());
app.use(express.json());

// Global Request Logger for troubleshooting
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

// Configure Multer memory storage (files processed in memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 } // 30MB Max
});

// Configure Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Real-time connections handler
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Join designated channel rooms
  socket.on('join', (roomName) => {
    socket.join(roomName);
    console.log(`Socket ${socket.id} joined room: ${roomName}`);
  });

  // Handle agent notifications
  socket.on('print-job-finished', async ({ orderId, success, error }) => {
    console.log(`Print job finished: ${orderId}, success=${success}`);
    const newStatus = success ? 'completed' : 'failed';
    
    try {
      const { data, error: dbError } = await supabase
        .from('orders')
        .update({ order_status: newStatus })
        .eq('id', orderId)
        .select()
        .single();

      if (!dbError && data) {
        // Notify customer tracking client and admin dashboard
        io.to(`order_${orderId}`).emit('order-status-updated', { status: newStatus, error });
        io.to('admin').emit('order-status-updated', { orderId, status: newStatus });
      }
    } catch (err) {
      console.error('Database update failed on print-job-finished:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

/* ================= CUSTOMER PORTAL ENDPOINTS ================= */

// Upload PDF and create initial order
app.post('/api/orders/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    // 1. Parse page count from PDF buffer
    let pageCount = 1;
    try {
      const pdfData = await pdfParse(req.file.buffer);
      pageCount = pdfData.numpages;
    } catch (pdfErr) {
      console.warn('pdf-parse failed, falling back to 1 page:', pdfErr.message);
    }

    // 2. Upload PDF to Supabase Storage
    const fileName = `jobs/${Date.now()}_${req.file.originalname.replace(/[^a-zA-Z0-9.]/g, '_')}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('print-jobs')
      .upload(fileName, req.file.buffer, {
        contentType: 'application/pdf',
        upsert: true
      });

    if (uploadError) {
      console.error('Supabase upload error:', uploadError);
      return res.status(500).json({ error: 'Failed to save print file to cloud storage.' });
    }

    // 3. Create database order entry
    const orderId = `ORD_${Math.random().toString(36).substring(2, 11).toUpperCase()}`;
    const newOrder = {
      id: orderId,
      kiosk_id: req.body.kioskId || 'Kiosk_01',
      file_name: req.file.originalname,
      storage_path: fileName,
      total_pages: pageCount,
      price: parseFloat(req.body.price) || 0.0,
      copies: parseInt(req.body.copies) || 1,
      color_mode: req.body.colorMode || 'bw',
      duplex: req.body.duplex || 'single',
      pages_range: req.body.pagesRange || 'all',
      order_status: 'pending_payment',
      payment_status: 'pending'
    };

    const { error: dbError } = await supabase.from('orders').insert([newOrder]);

    if (dbError) {
      console.error('Supabase DB error:', dbError);
      // Clean up uploaded file
      await supabase.storage.from('print-jobs').remove([fileName]);
      return res.status(500).json({ error: 'Failed to record print order in database.' });
    }

    res.json(newOrder);
  } catch (error) {
    console.error('Upload endpoint error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Update order status to pending_approval when "I Have Paid" is clicked
app.post('/api/orders/:id/pay', async (req, res) => {
  const { id } = req.params;
  try {
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({ order_status: 'pending_approval' })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      return res.status(500).json({ error: 'Failed to update payment status.' });
    }

    // Broadcast to Admin room
    io.to('admin').emit('new-order-received', updatedOrder);
    // Broadcast to specific client tracking room
    io.to(`order_${id}`).emit('order-status-updated', { status: 'pending_approval' });

    res.json({ success: true, order: updatedOrder });
  } catch (error) {
    console.error('Pay endpoint error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Fetch single order status details
app.get('/api/orders/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    res.json(order);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});


/* ================= OPERATOR PANEL ENDPOINTS ================= */

// Fetch all active/pending orders for admin
app.get('/api/admin/orders', async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: 'Failed to retrieve orders.' });
    }

    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Approve order: Confirm payment and notify local print agent
app.post('/api/admin/orders/:id/accept', async (req, res) => {
  const { id } = req.params;
  try {
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Update database status
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({ 
        order_status: 'accepted',
        payment_status: 'verified'
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      return res.status(500).json({ error: 'Failed to approve order.' });
    }

    // Create a temporary secure download URL for the print agent (valid for 1 hour)
    const { data: urlData, error: urlError } = await supabase.storage
      .from('print-jobs')
      .createSignedUrl(order.storage_path, 3600);

    if (urlError) {
      console.error('Failed to generate download URL:', urlError);
      return res.status(500).json({ error: 'Failed to generate download link.' });
    }

    // Emit print instruction to agent room
    io.to('agent').emit('print-job-approved', {
      ...updatedOrder,
      downloadUrl: urlData.signedUrl
    });

    // Notify customer tracking client
    io.to(`order_${id}`).emit('order-status-updated', { status: 'accepted' });

    res.json({ success: true, order: updatedOrder });
  } catch (error) {
    console.error('Accept endpoint error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Reject order: Cancel payment verification and reject print job
app.post('/api/admin/orders/:id/reject', async (req, res) => {
  const { id } = req.params;
  try {
    const { data: updatedOrder, error } = await supabase
      .from('orders')
      .update({ order_status: 'rejected' })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: 'Failed to reject order.' });
    }

    // Notify customer tracking client
    io.to(`order_${id}`).emit('order-status-updated', { status: 'rejected' });

    res.json({ success: true, order: updatedOrder });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/* ================= 24-HOUR CLEANUP CRON JOB ================= */

// Runs at the start of every hour (0 * * * *)
cron.schedule('0 * * * *', async () => {
  console.log('Running automated 24-hour cleanup cron sweep...');
  
  try {
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    // 1. Fetch expired orders
    const { data: oldOrders, error: fetchError } = await supabase
      .from('orders')
      .select('id, storage_path')
      .lt('created_at', cutoffTime);

    if (fetchError) {
      console.error('Cleanup cron: failed to fetch records:', fetchError);
      return;
    }

    if (oldOrders && oldOrders.length > 0) {
      const pathsToDelete = oldOrders.map(o => o.storage_path);
      const idsToDelete = oldOrders.map(o => o.id);

      // 2. Remove PDFs from storage
      const { error: storageError } = await supabase.storage
        .from('print-jobs')
        .remove(pathsToDelete);

      if (storageError) {
        console.error('Cleanup cron: failed to delete storage files:', storageError);
      }

      // 3. Remove order entries from database
      const { error: dbError } = await supabase
        .from('orders')
        .delete()
        .in('id', idsToDelete);

      if (dbError) {
        console.error('Cleanup cron: failed to delete database records:', dbError);
      }

      console.log(`Cleanup completed. Removed ${oldOrders.length} expired jobs.`);
    } else {
      console.log('No expired print jobs found to clean.');
    }
  } catch (err) {
    console.error('Cleanup cron crashed:', err);
  }
});

// Start Server listening
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Scan2Print API Server running on port ${PORT}`);
});
