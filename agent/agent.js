const io = require('socket.io-client');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const ptp = require('pdf-to-printer');
require('dotenv').config();

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:5000';
const PRINTER_NAME = process.env.PRINTER_NAME || ''; // If empty, will use default Windows printer

console.log('--------------------------------------------------');
console.log('Starting Scan2Print Silent Windows Print Agent...');
console.log(`Connecting to Server: ${SERVER_URL}`);
console.log(`Target Printer: ${PRINTER_NAME ? PRINTER_NAME : 'Default Windows Printer'}`);
console.log('--------------------------------------------------');

const socket = io(SERVER_URL);

socket.on('connect', () => {
  console.log('Successfully connected to Scan2Print API server via WebSocket.');
  
  // Join the print agent room
  socket.emit('join', 'agent');
});

socket.on('connect_error', (error) => {
  console.error('Connection error with server:', error.message);
});

socket.on('disconnect', () => {
  console.warn('Disconnected from server. Retrying connection...');
});

// Listen to approved print instructions
socket.on('print-job-approved', async (job) => {
  console.log(`\n[NEW JOB] Received Print Command for Order: #${job.id.replace('ORD_', '')}`);
  console.log(`- File Name: ${job.file_name}`);
  console.log(`- Pages: ${job.total_pages} | Copies: ${job.copies}`);
  console.log(`- Mode: ${job.color_mode === 'color' ? 'Color' : 'B&W'} | Layout: ${job.duplex === 'double' ? 'Double-sided' : 'Single-sided'}`);
  console.log(`- Page Range: ${job.pages_range}`);

  const tempFilePath = path.join(__dirname, `temp_job_${job.id}.pdf`);

  try {
    // 1. Download PDF file
    console.log('Downloading print file from cloud storage...');
    const response = await axios({
      method: 'GET',
      url: job.downloadUrl,
      responseType: 'stream'
    });

    const writer = fs.createWriteStream(tempFilePath);
    response.data.pipe(writer);

    await new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
    console.log('Download complete. Proceeding to print silently...');

    // 2. Call PDF-To-Printer (PTP) silent print command wrapper
    const printOptions = {
      printer: PRINTER_NAME || undefined, // undefined uses the default system printer
      copies: job.copies || 1,
      color: job.color_mode === 'color',
      duplex: job.duplex === 'double' ? 'duplex' : 'simplex',
      pages: job.pages_range !== 'all' ? job.pages_range : undefined
    };

    console.log('Sending job to Windows Spooler with settings:', printOptions);
    await ptp.print(tempFilePath, printOptions);
    console.log('Print spooler request submitted successfully.');

    // 3. Emit success back to the server
    socket.emit('print-job-finished', {
      orderId: job.id,
      success: true
    });

  } catch (error) {
    console.error('ERROR processing print job:', error.message);
    
    // Emit failure back to the server
    socket.emit('print-job-finished', {
      orderId: job.id,
      success: false,
      error: error.message
    });
  } finally {
    // 4. Always clean up local temp files
    if (fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
        console.log('Cleaned up temporary job files.');
      } catch (err) {
        console.error('Failed to clean up temp file:', err.message);
      }
    }
  }
});
