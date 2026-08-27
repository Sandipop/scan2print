import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Printer, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import Button from './Button';

export default function OrderTracking({ order: initialOrder, onReset }) {
  const [order, setOrder] = useState(initialOrder);
  const { id, price, order_status } = order;

  const getApiUrl = () => {
    const origin = window.location.origin;
    return origin.includes(':5173') ? origin.replace(':5173', ':5000') : 'http://localhost:5000';
  };

  useEffect(() => {
    // 1. Initial fetch on mount to ensure we are synced with the database
    fetch(`${getApiUrl()}/api/orders/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data && data.order_status) {
          setOrder(data);
        }
      })
      .catch(err => console.error('Error fetching initial order status:', err));

    // 2. Setup Socket.io real-time listener
    if (!window.io) {
      console.warn('Socket.io script not loaded in index.html, falling back to basic display.');
      return;
    }

    const socket = window.io(getApiUrl());

    // Join room for this order
    socket.emit('join', `order_${id}`);

    // Listen for status changes
    socket.on('order-status-updated', (payload) => {
      console.log('Websocket update received:', payload);
      setOrder(prev => ({
        ...prev,
        order_status: payload.status
      }));
    });

    return () => {
      socket.disconnect();
    };
  }, [id]);

  // Helper to map status to visual styles and messages
  const getStatusConfig = () => {
    switch (order_status) {
      case 'pending_approval':
        return {
          icon: <Clock className="w-12 h-12 stroke-[1.5] text-amber-500 animate-spin" />,
          bgColor: 'bg-amber-50 dark:bg-amber-950/20',
          borderColor: 'border-amber-100 dark:border-amber-900/30',
          title: 'Verifying Payment',
          description: 'Please pay at the shop counter or scan the UPI QR code to complete your order. Waiting for operator confirmation.',
          stepIndex: 1
        };
      case 'accepted':
        return {
          icon: <Clock className="w-12 h-12 stroke-[1.5] text-indigo-500 animate-pulse" />,
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/20',
          borderColor: 'border-indigo-100 dark:border-indigo-900/30',
          title: 'Payment Confirmed',
          description: 'Your payment was verified! Your job is in the print queue and will start shortly.',
          stepIndex: 2
        };
      case 'printing':
        return {
          icon: <Printer className="w-12 h-12 stroke-[1.5] text-indigo-600 animate-bounce" />,
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/20',
          borderColor: 'border-indigo-100 dark:border-indigo-900/30',
          title: 'Printing Document',
          description: 'The Windows Print Agent is active. Your pages are printing now.',
          stepIndex: 3
        };
      case 'completed':
        return {
          icon: <CheckCircle2 className="w-12 h-12 stroke-[1.5] text-emerald-500" />,
          bgColor: 'bg-emerald-50 dark:bg-emerald-950/20',
          borderColor: 'border-emerald-100 dark:border-emerald-900/30',
          title: 'Print Job Successful',
          description: 'Your document has been printed! Please collect it from the operator desk.',
          stepIndex: 4
        };
      case 'rejected':
        return {
          icon: <XCircle className="w-12 h-12 stroke-[1.5] text-rose-500" />,
          bgColor: 'bg-rose-50 dark:bg-rose-950/20',
          borderColor: 'border-rose-100 dark:border-rose-900/30',
          title: 'Order Rejected',
          description: 'The payment could not be verified, or the job was rejected by the operator. Please contact the desk.',
          stepIndex: 0
        };
      case 'failed':
        return {
          icon: <AlertTriangle className="w-12 h-12 stroke-[1.5] text-rose-500" />,
          bgColor: 'bg-rose-50 dark:bg-rose-950/20',
          borderColor: 'border-rose-100 dark:border-rose-900/30',
          title: 'Printing Failed',
          description: 'A printer error occurred during the job (out of paper, jam, offline). Please check with the operator.',
          stepIndex: 0
        };
      default:
        return {
          icon: <Clock className="w-12 h-12 stroke-[1.5] text-indigo-500" />,
          bgColor: 'bg-slate-50 dark:bg-slate-900',
          borderColor: 'border-slate-200 dark:border-slate-800',
          title: 'Order Processing',
          description: 'Connecting to kiosk server to retrieve status...',
          stepIndex: 1
        };
    }
  };

  const statusConfig = getStatusConfig();

  return (
    <div className="w-full max-w-md mx-auto px-3 sm:px-0 text-center">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl transition-all duration-300">
        
        {/* Status Indicator Area */}
        <div className="flex flex-col items-center mb-6">
          <div className={`p-4 rounded-full mb-4 ${statusConfig.bgColor}`}>
            {statusConfig.icon}
          </div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {statusConfig.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 max-w-[320px] leading-relaxed">
            {statusConfig.description}
          </p>
        </div>

        {/* Real-time Progress Steps (Only visible if not failed/rejected) */}
        {statusConfig.stepIndex > 0 && (
          <div className="flex items-center justify-between w-full px-4 mb-6 relative">
            {/* Background Line */}
            <div className="absolute left-8 right-8 top-1/2 h-0.5 bg-slate-200 dark:bg-slate-800 -translate-y-1/2 -z-0"></div>
            {/* Active Highlight Line */}
            <div 
              className="absolute left-8 top-1/2 h-0.5 bg-indigo-500 -translate-y-1/2 -z-0 transition-all duration-500"
              style={{
                width: `${((statusConfig.stepIndex - 1) / 3) * 80}%`
              }}
            ></div>

            {[
              { idx: 1, label: 'Verify' },
              { idx: 2, label: 'Queued' },
              { idx: 3, label: 'Print' },
              { idx: 4, label: 'Done' }
            ].map(step => {
              const isActive = statusConfig.stepIndex >= step.idx;
              const isCurrent = statusConfig.stepIndex === step.idx;

              return (
                <div key={step.idx} className="flex flex-col items-center z-10">
                  <div 
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                      isCurrent
                        ? 'bg-indigo-600 text-white ring-4 ring-indigo-500/20'
                        : isActive
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-450 dark:text-slate-500'
                    }`}
                  >
                    {isActive && step.idx < statusConfig.stepIndex ? '✓' : step.idx}
                  </div>
                  <span className={`text-[10px] font-semibold mt-1.5 ${
                    isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                  }`}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Ticket ID & Receipt Display */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-900 rounded-2xl p-3">
            <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider block">
              Order ID
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono tracking-wider block mt-1">
              #{id.replace('ORD_', '')}
            </span>
          </div>

          <div className="bg-indigo-50/25 dark:bg-indigo-950/10 border border-indigo-100/30 dark:border-indigo-900/20 rounded-2xl p-3">
            <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider block">
              Amount
            </span>
            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1 block">
              ₹{price.toFixed(2)}
            </span>
          </div>
        </div>

        <Button
          variant="secondary"
          size="lg"
          className="w-full justify-center"
          onClick={onReset}
          disabled={['pending_approval', 'accepted', 'printing'].includes(order_status)}
        >
          Print Another Document <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
