import React from 'react';
import { FileText, Layers, Copy, Paintbrush } from 'lucide-react';

export default function PrintOptionsForm({ options, onChange, pageCount, pricingRules }) {
  const { colorMode, duplex, copies, pagesRange, customPages } = options;

  // Destructure rates (with defaults)
  const bwRate = pricingRules?.bwRate ?? 2;
  const colorRate = pricingRules?.colorRate ?? 10;
  const doubleSidedDiscount = pricingRules?.doubleSidedDiscount ?? 0.5; // discount per page if double sided

  // Helper to parse custom pages and calculate page count
  const calculateSelectedPagesCount = () => {
    if (pagesRange === 'all') return pageCount;

    if (!customPages.trim()) return 0;

    // Parse format like "1, 2, 4-7, 10"
    const parts = customPages.split(',');
    let count = 0;
    const resolvedPages = new Set();

    for (let part of parts) {
      part = part.trim();
      if (/^\d+$/.test(part)) {
        const pNum = parseInt(part, 10);
        if (pNum >= 1 && pNum <= pageCount) {
          resolvedPages.add(pNum);
        }
      } else if (/^\d+-\d+$/.test(part)) {
        const [start, end] = part.split('-').map(Number);
        if (start <= end && start >= 1 && end <= pageCount) {
          for (let i = start; i <= end; i++) {
            resolvedPages.add(i);
          }
        }
      }
    }
    return resolvedPages.size;
  };

  const selectedPages = calculateSelectedPagesCount();
  const perPageCost = colorMode === 'color' ? colorRate : bwRate;
  const perPageDiscount = duplex === 'double' ? doubleSidedDiscount : 0;
  const finalPerPageCost = Math.max(0.5, perPageCost - perPageDiscount);
  const totalCost = selectedPages * copies * finalPerPageCost;

  const handleOptionChange = (key, value) => {
    onChange({
      ...options,
      [key]: value
    });
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl transition-all duration-300">
      

      <div className="space-y-6">
        {/* Color Options */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Paintbrush className="w-4 h-4 text-indigo-500" /> Color Mode
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleOptionChange('colorMode', 'bw')}
              className={`py-3 px-4 rounded-2xl border text-sm font-semibold transition-all ${
                colorMode === 'bw'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-slate-650 dark:text-slate-400'
              }`}
            >
              Black & White <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">₹{bwRate}/page</span>
            </button>
            <button
              type="button"
              onClick={() => handleOptionChange('colorMode', 'color')}
              className={`py-3 px-4 rounded-2xl border text-sm font-semibold transition-all ${
                colorMode === 'color'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-slate-650 dark:text-slate-400'
              }`}
            >
              Full Color <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">₹{colorRate}/page</span>
            </button>
          </div>
        </div>

        {/* Duplex options */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-indigo-500" /> Sides
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleOptionChange('duplex', 'single')}
              className={`py-3 px-4 rounded-2xl border text-sm font-semibold transition-all ${
                duplex === 'single'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-slate-650 dark:text-slate-400'
              }`}
            >
              Single-Sided <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">Standard rate</span>
            </button>
            <button
              type="button"
              onClick={() => handleOptionChange('duplex', 'double')}
              className={`py-3 px-4 rounded-2xl border text-sm font-semibold transition-all ${
                duplex === 'double'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-slate-650 dark:text-slate-400'
              }`}
            >
              Double-Sided <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">Save ₹{doubleSidedDiscount}/page side</span>
            </button>
          </div>
        </div>

        {/* Range and copies */}
        <div className="grid grid-cols-2 gap-4">
          {/* Copies counter */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Copy className="w-4 h-4 text-indigo-500" /> Copies
            </label>
            <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => handleOptionChange('copies', Math.max(1, copies - 1))}
                className="w-12 py-3 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-855 font-bold transition"
              >
                -
              </button>
              <span className="flex-1 text-center font-bold text-slate-800 dark:text-slate-200 font-mono">
                {copies}
              </span>
              <button
                type="button"
                onClick={() => handleOptionChange('copies', copies + 1)}
                className="w-12 py-3 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-855 font-bold transition"
              >
                +
              </button>
            </div>
          </div>

          {/* Page Range Select */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-indigo-500" /> Page Range
            </label>
            <div className="grid grid-cols-2 gap-2 border border-slate-200 dark:border-slate-800 rounded-2xl p-1 bg-slate-50 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => handleOptionChange('pagesRange', 'all')}
                className={`py-2 text-xs font-semibold rounded-xl transition ${
                  pagesRange === 'all'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                All ({pageCount})
              </button>
              <button
                type="button"
                onClick={() => handleOptionChange('pagesRange', 'custom')}
                className={`py-2 text-xs font-semibold rounded-xl transition ${
                  pagesRange === 'custom'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                Custom
              </button>
            </div>
          </div>
        </div>

        {/* Custom Pages input */}
        {pagesRange === 'custom' && (
          <div className="space-y-1.5 animate-fade-in">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pages to Print (e.g. 1, 3, 5-8)
            </label>
            <input
              type="text"
              value={customPages}
              onChange={(e) => handleOptionChange('customPages', e.target.value)}
              placeholder={`Enter pages between 1 and ${pageCount}`}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none text-sm transition"
            />
          </div>
        )}

        {/* Pricing Summary Widget */}
        <div className="mt-6 p-4 rounded-2xl bg-gradient-to-br from-indigo-600/5 to-indigo-600/5 border border-indigo-100 dark:border-indigo-950/30 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Estimated Cost</span>
            <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
              ₹{totalCost.toFixed(2)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-500 dark:text-slate-400 block font-mono">
              {selectedPages} pages × {copies} {copies > 1 ? 'copies' : 'copy'}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-550 block">
              Rate: ₹{finalPerPageCost.toFixed(2)}/page side
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
