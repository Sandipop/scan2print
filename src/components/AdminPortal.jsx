import React, { useState, useEffect } from 'react';
import { 
  Printer, 
  Check, 
  X, 
  Clock, 
  FileText, 
  Layers, 
  Paintbrush, 
  Copy, 
  CreditCard, 
  TrendingUp,
  Activity,
  CheckCircle2,
  XCircle,
  Play,
  Settings
} from 'lucide-react';
import Button from './Button';

export default function AdminPortal({ pricingRules, onUpdateRules, initialOrders = [] }) {
  const [orders, setOrders] = useState([]);

  const getApiUrl = () => {
    const origin = window.location.origin;
    return origin.includes(':5173') ? origin.replace(':5173', ':5000') : 'http://localhost:5000';
  };

  const handleAction = async (orderId, action) => {
    const endpoint = action === 'accept' ? 'accept' : 'reject';
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/orders/${orderId}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (res.ok) {
        const data = await res.json();
        // Server returns the updated order
        setOrders(prev =>
          prev.map(ord => ord.id === orderId ? data.order : ord)
        );
      }
    } catch (err) {
      console.error('Failed to trigger action:', err);
    }
  };

  // Fetch orders and connect sockets on mount
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch(`${getApiUrl()}/api/admin/orders`);
        if (res.ok) {
          const data = await res.json();
          setOrders(data);
        }
      } catch (err) {
        console.error('Failed to fetch orders:', err);
      }
    };
    fetchOrders();

    if (!window.io) {
      console.warn('Socket.io script not loaded in index.html, skipping WebSocket listeners.');
      return;
    }

    const socket = window.io(getApiUrl());
    
    socket.emit('join', 'admin');

    socket.on('new-order-received', (newOrder) => {
      console.log('WS Admin: New order received:', newOrder);
      setOrders(prev => {
        if (prev.some(o => o.id === newOrder.id)) return prev;
        showNativeNotification(newOrder);
        return [newOrder, ...prev];
      });
    });

    socket.on('order-status-updated', ({ orderId, status }) => {
      console.log('WS Admin: Order status update received:', orderId, status);
      setOrders(prev => 
        prev.map(ord => ord.id === orderId ? { ...ord, order_status: status } : ord)
      );
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Request browser Notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }
  }, []);

  // Listen to Accept/Reject actions completed by the Service Worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      const handleServiceWorkerMessage = (event) => {
        if (event.data) {
          if (event.data.type === 'NOTIFICATION_ACTION_SUCCESS') {
            const { orderId, order } = event.data;
            setOrders(prev =>
              prev.map(ord => ord.id === orderId ? order : ord)
            );
          } else if (event.data.type === 'NOTIFICATION_ACTION') {
            // Fallback for cached service workers: trigger API action from the active page
            const { action, orderId } = event.data;
            handleAction(orderId, action);
          }
        }
      };

      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      };
    }
  }, []);

  // Helper to show a native OS toast notification with Accept/Reject actions
  const showNativeNotification = (order) => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready.then(registration => {
            registration.showNotification('New Print Received', {
              body: `${order.file_name} (${order.total_pages || 1} pages, ₹${order.price.toFixed(2)})`,
              tag: order.id,
              data: { orderId: order.id },
              icon: '/favicon.svg',
              requireInteraction: true, // Keep notification visible on screen
              actions: [
                { action: 'accept', title: 'Accept & Print' },
                { action: 'reject', title: 'Reject' }
              ]
            }).catch(err => {
              // Fallback if showNotification fails
              new Notification('New Print Received', {
                body: `${order.file_name} (${order.total_pages || 1} pages, ₹${order.price.toFixed(2)})`,
                icon: '/favicon.svg'
              });
            });
          }).catch(err => {
            // Fallback if ready promise fails
            new Notification('New Print Received', {
              body: `${order.file_name} (${order.total_pages || 1} pages, ₹${order.price.toFixed(2)})`,
              icon: '/favicon.svg'
            });
          });
        } else {
          // Fallback if serviceWorker is not supported
          new Notification('New Print Received', {
            body: `${order.file_name} (${order.total_pages || 1} pages, ₹${order.price.toFixed(2)})`,
            icon: '/favicon.svg'
          });
        }
      }
    }
  };

  const [showSettings, setShowSettings] = useState(false);
  const [editingRules, setEditingRules] = useState({ ...pricingRules });
  const [showSettingsSaved, setShowSettingsSaved] = useState(false);

  const handleSaveRules = (e) => {
    e.preventDefault();
    onUpdateRules(editingRules);
    setShowSettingsSaved(true);
    setTimeout(() => {
      setShowSettingsSaved(false);
      setShowSettings(false);
    }, 2000);
  };

  const pendingOrders = orders.filter(ord => ord.order_status === 'pending_approval');
  const activeJobs = orders.filter(ord => ord.order_status === 'printing');
  const finishedJobs = orders.filter(ord => ['completed', 'rejected'].includes(ord.order_status));

  // Time formatter helper
  const formatTimeAgo = (isoString) => {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins === 1) return '1 min ago';
    return `${diffMins} mins ago`;
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-2 sm:py-6">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 rounded-2xl">
            <Printer className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">Operator Dashboard</h1>
            <p className="text-xs text-slate-400 mt-0.5">Manage kiosk prints and payment confirmations</p>
          </div>
        </div>
        
        {/* Actions & Status widget */}
        <div className="flex flex-wrap items-center gap-3 w-fit">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 rounded-2xl text-slate-205 text-xs font-bold transition active:scale-[0.98] select-none cursor-pointer"
          >
            <Settings className="w-4 h-4 text-indigo-400" />
            Pricing Rules
          </button>

          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 px-4 py-2.5 rounded-2xl text-emerald-400 text-xs font-bold select-none">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Printer Online
          </div>
        </div>
      </div>

      {/* Collapsible Pricing Settings Panel */}
      {showSettings && (
        <div className="mb-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl animate-fade-in">
          <h2 className="text-sm font-bold text-slate-850 dark:text-white mb-4 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Settings className="w-4 h-4 text-indigo-500 animate-spin-once" />
            Pricing Configuration
          </h2>
          <form onSubmit={handleSaveRules} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">B&W Rate (₹)</label>
              <input 
                type="number" 
                step="0.5" 
                min="0.5"
                value={editingRules.bwRate} 
                onChange={(e) => setEditingRules(prev => ({ ...prev, bwRate: parseFloat(e.target.value) }))}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 text-slate-850 dark:text-white rounded-2xl py-2.5 px-3.5 focus:outline-none focus:border-indigo-500 text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Color Rate (₹)</label>
              <input 
                type="number" 
                step="0.5" 
                min="0.5"
                value={editingRules.colorRate} 
                onChange={(e) => setEditingRules(prev => ({ ...prev, colorRate: parseFloat(e.target.value) }))}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 text-slate-850 dark:text-white rounded-2xl py-2.5 px-3.5 focus:outline-none focus:border-indigo-500 text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Duplex Discount (₹)</label>
              <input 
                type="number" 
                step="0.1" 
                min="0"
                value={editingRules.doubleSidedDiscount} 
                onChange={(e) => setEditingRules(prev => ({ ...prev, doubleSidedDiscount: parseFloat(e.target.value) }))}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-255 dark:border-slate-800 text-slate-850 dark:text-white rounded-2xl py-2.5 px-3.5 focus:outline-none focus:border-indigo-500 text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Shop UPI ID</label>
              <input 
                type="text" 
                value={editingRules.shopUPI || ''} 
                onChange={(e) => setEditingRules(prev => ({ ...prev, shopUPI: e.target.value }))}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-255 dark:border-slate-800 text-slate-850 dark:text-white rounded-2xl py-2.5 px-3.5 focus:outline-none focus:border-indigo-500 text-xs font-mono"
                required
              />
            </div>
            
            <div className="sm:col-span-2 md:col-span-4 flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 mt-2">
              {showSettingsSaved ? (
                <span className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-450 font-bold">
                  <CheckCircle2 className="w-4 h-4" /> Pricing updated successfully!
                </span>
              ) : (
                <span></span>
              )}
              <div className="flex gap-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    setEditingRules({ ...pricingRules });
                    setShowSettings(false);
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  variant="primary" 
                  size="sm"
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  Save Rules
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Main split grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Order Requests Queue (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-md font-bold text-slate-850 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              Pending Approvals 
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                {pendingOrders.length}
              </span>
            </h2>
          </div>

          {pendingOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 shadow-md">
              <CheckCircle2 className="w-12 h-12 mb-3 text-emerald-500 opacity-80" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">All caught up!</p>
              <p className="text-xs text-slate-450 dark:text-slate-500 mt-1">No orders are waiting for payment verification.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingOrders.map(order => (
                <div 
                  key={order.id} 
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-md hover:shadow-lg transition-all duration-300 relative overflow-hidden"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-xl">
                        #{order.id.replace('ORD_', '')}
                      </span>
                      <span className="text-[10px] text-slate-450 font-bold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                        {order.kiosk_id}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatTimeAgo(order.created_at)}
                    </span>
                  </div>

                  {/* Document and Details */}
                  <div className="flex items-start gap-3 mb-4">
                    <div className="p-2 bg-slate-50 dark:bg-slate-950 rounded-xl text-slate-400 shrink-0">
                      <FileText className="w-8 h-8" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-850 dark:text-white truncate" title={order.file_name}>
                        {order.file_name}
                      </h3>
                      
                      {/* Badge options row */}
                      <div className="flex flex-wrap gap-2 mt-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-150/60 dark:bg-slate-800 text-slate-650 dark:text-slate-355">
                          {order.total_pages ?? 1} {order.total_pages > 1 ? 'pages' : 'page'}
                        </span>
                        
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                          order.color_mode === 'color' 
                            ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-455 border border-rose-100 dark:border-rose-900/20' 
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-355'
                        }`}>
                          <Paintbrush className="w-3 h-3" />
                          {order.color_mode === 'color' ? 'Color' : 'B&W'}
                        </span>

                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-155/60 dark:bg-slate-800 text-slate-655 dark:text-slate-355">
                          <Copy className="w-3 h-3" />
                          {order.copies} {order.copies > 1 ? 'copies' : 'copy'}
                        </span>

                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-155/60 dark:bg-slate-800 text-slate-655 dark:text-slate-355">
                          <Layers className="w-3 h-3" />
                          {order.duplex === 'double' ? 'Double-sided' : 'Single-sided'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Info & Action Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">Total Cost</span>
                        <span className="text-lg font-black text-slate-850 dark:text-white font-mono">₹{order.price.toFixed(2)}</span>
                      </div>
                      
                      {/* Payment method badge */}
                      <span className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider ${
                        order.payment_method === 'upi'
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30'
                          : 'bg-amber-50/80 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30'
                      }`}>
                        {order.payment_method}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="rose-light"
                        className="flex-1 sm:flex-none py-2 px-4 font-bold border border-rose-200 dark:border-rose-900/40 active:scale-[0.97]"
                        icon={X}
                        onClick={() => handleAction(order.id, 'reject')}
                      >
                        Reject
                      </Button>
                      <Button
                        variant="primary"
                        className="flex-1 sm:flex-none py-2 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md hover:shadow-lg active:scale-[0.97]"
                        icon={Check}
                        onClick={() => handleAction(order.id, 'accept')}
                      >
                        Accept & Print
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Simple Printing status & history logs */}
        <div className="space-y-6">
          
          {/* Active Queue */}
          <div>
            <h2 className="text-md font-bold text-slate-850 dark:text-slate-200 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" /> Active Printing
            </h2>
            
            {activeJobs.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl">
                No active jobs currently printing.
              </div>
            ) : (
              <div className="space-y-3">
                {activeJobs.map(job => (
                  <div key={job.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-sm relative overflow-hidden">
                    {/* Pulsing printing background bar */}
                    <div className="absolute inset-0 bg-blue-500/5 dark:bg-blue-500/10 w-full animate-pulse pointer-events-none" />
                    
                    <div className="min-w-0 flex-1 z-10">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                          #{job.id.replace('ORD_', '')}
                        </span>
                        <span className="text-[9px] bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 font-bold px-1.5 py-0.5 rounded">
                          Printing
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-1">
                        {job.file_name}
                      </p>
                    </div>
                    <div className="flex-shrink-0 ml-3 z-10">
                      <div className="w-7 h-7 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* History log */}
          <div>
            <h2 className="text-md font-bold text-slate-850 dark:text-slate-200 uppercase tracking-wider mb-4">
              Recent Logs
            </h2>

            {finishedJobs.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl">
                No completed history logs.
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl divide-y divide-slate-100 dark:divide-slate-800 shadow-sm overflow-hidden">
                {finishedJobs.map(job => (
                  <div key={job.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-950/20 transition-all">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-slate-500">
                          #{job.id.replace('ORD_', '')}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {job.kiosk_id}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate mt-0.5" title={job.file_name}>
                        {job.file_name}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <span className="font-mono text-slate-600 dark:text-slate-400 font-semibold font-bold">₹{job.price.toFixed(0)}</span>
                      {job.order_status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 font-bold" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-500 font-bold" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
