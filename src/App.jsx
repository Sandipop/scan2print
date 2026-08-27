import React, { useState } from 'react';
import CustomerPortal from './components/CustomerPortal';
import AdminPortal from './components/AdminPortal';

export default function App() {
  const [pricingRules, setPricingRules] = useState({
    bwRate: 2,
    colorRate: 10,
    doubleSidedDiscount: 0.5,
    shopUPI: '12345.print@okaxis', // realistic fallback shop UPI ID
  });

  const handleUpdateRules = (newRules) => {
    setPricingRules(newRules);
  };

  // Determine path using standard location API (separates portals without toggles)
  const isAdminPath = window.location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors duration-300">
      {/* Main Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-2 sm:px-4 py-6 sm:py-12 flex flex-col justify-center">
        {isAdminPath ? (
          <AdminPortal pricingRules={pricingRules} onUpdateRules={handleUpdateRules} />
        ) : (
          <CustomerPortal pricingRules={pricingRules} />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full text-center py-6 border-t border-slate-200/50 dark:border-slate-900/50 text-[11px] text-slate-400 font-mono">
        Scan2Print
      </footer>
    </div>
  );
}
