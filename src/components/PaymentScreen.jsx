import React, { useState } from 'react';
import { Loader2, FileText, Layers, Printer, Palette, Hash, ArrowLeft } from 'lucide-react';
import Button from './Button';

export default function PaymentScreen({
  amount,
  selectedFile,
  printOptions,
  pageCount,
  pricingRules,
  onPaymentSubmitted,
  onBack,
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      onPaymentSubmitted('counter_payment');
      setIsSubmitting(false);
    }, 1200);
  };

  const rate = printOptions.colorMode === 'color' ? pricingRules.colorRate : pricingRules.bwRate;
  const isDuplex = printOptions.duplex !== 'single';
  const hasDiscount = isDuplex && pricingRules.duplexDiscount > 0;
  const singleCopyTotal = pageCount * rate * (hasDiscount ? (1 - pricingRules.duplexDiscount / 100) : 1);

  return (
    <div className="w-full max-w-lg mx-auto px-3 sm:px-0">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl transition-all duration-300">

        {/* Document & Print Config Summary */}
        <div className="space-y-4 mb-6">
          <div className="flex items-start gap-3 p-3.5 bg-slate-50 dark:bg-slate-950/45 rounded-2xl">
            <div className="p-2 bg-indigo-100 dark:bg-indigo-950/40 rounded-xl text-indigo-600 dark:text-indigo-400">
              <FileText className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font- text-slate-400 tracking-wider block">
                Selected Document
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                {selectedFile.name}
              </h4>
              <span className="text-xs text-slate-500 mt-1 block">
                {pageCount} Page{pageCount > 1 ? 's' : ''}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-950/45 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-400  tracking-wider block">
                Color Mode
              </span>
              <div className="flex items-center gap-1.5 mt-2">
                
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {printOptions.colorMode === 'color' ? 'Color' : 'B&W'}
                </span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/45 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-400   tracking-wider block">
                Layout
              </span>
              <div className="flex items-center gap-1.5 mt-2">

                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isDuplex ? 'Double-sided' : 'Single-sided'}
                </span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/45 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-400 tracking-wider block">
                Copies
              </span>
              <div className="flex items-center gap-1.5 mt-2">

                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {printOptions.copies}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Receipt / Pricing Breakdown */}
        <div className="border-t border-b border-dashed border-slate-200 dark:border-slate-800 py-4 mb-6">
          <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">
            Pricing Estimate
          </h5>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span> Per page cost ({printOptions.colorMode === 'color' ? 'Color' : 'B&W'})</span>
              <span className="font-mono">₹{rate.toFixed(2)}</span>
            </div>

            {hasDiscount && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-450 font-medium">
                <span>Duplex Discount ({pricingRules.duplexDiscount}%)</span>
                <span className="font-mono">-{pricingRules.duplexDiscount}%</span>
              </div>
            )}

            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Pages</span>
              <span className="font-mono">x{pageCount}</span>
            </div>

            {printOptions.copies > 1 && (
              <>
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Subtotal per Copy</span>
                  <span className="font-mono">₹{singleCopyTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Number of Copies</span>
                  <span className="font-mono">x{printOptions.copies}</span>
                </div>
              </>
            )}

            <div className="h-px bg-slate-100 dark:bg-slate-800 my-2" />

            <div className="flex justify-between items-baseline pt-1">
              <span className="text-sm font-bold text-slate-800 dark:text-white">Total Payable Amount</span>
              <span className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                ₹{amount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Counter Payment Alert */}
        <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/60 dark:border-indigo-900/30 rounded-2xl text-center mb-6">
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Please pay <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">₹{amount.toFixed(2)}</span> to the operator via <span className="font-bold">Cash</span> or <span className="font-bold">UPI</span> at the desk.
          </p>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            size="lg"
            onClick={onBack}
            disabled={isSubmitting}
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <Button
            variant="primary"
            size="lg"
            className="flex-1 animate-none"
            loading={isSubmitting}
            icon={isSubmitting ? null : Printer}
            onClick={handleSubmit}
          >
            {isSubmitting ? 'Submitting print request...' : 'Request Printing'}
          </Button>
        </div>
      </div>
    </div>
  );
}
