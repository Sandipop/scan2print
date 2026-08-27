import React, { useState, useEffect } from 'react';
import FileUploader from './FileUploader';
import ImageEditor from './ImageEditor';
import PrintOptionsForm from './PrintOptionsForm';
import PaymentScreen from './PaymentScreen';
import OrderConfirmation from './OrderTracking';
import { ArrowLeft, ArrowRight, FileText, Check } from 'lucide-react';
import Button from './Button';

export default function CustomerPortal({ pricingRules, kioskId = 'Kiosk_01' }) {
  const [step, setStep] = useState(1); // 1: Upload, 2: Image Edit, 3: Options, 4: Payment, 5: Confirmation
  const [selectedFile, setSelectedFile] = useState(null); // The final PDF file to print
  const [originalImageFile, setOriginalImageFile] = useState(null); // Saved raw image
  const [pageCount, setPageCount] = useState(1);
  const [isReadingPdf, setIsReadingPdf] = useState(false);

  const [printOptions, setPrintOptions] = useState({
    colorMode: 'bw',
    duplex: 'single',
    copies: 1,
    pagesRange: 'all',
    customPages: '',
  });

  const [order, setOrder] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const getApiUrl = () => {
    const origin = window.location.origin;
    return origin.includes(':5173') ? origin.replace(':5173', ':5000') : 'http://localhost:5000';
  };

  // Client-side PDF page count extractor
  const getPdfPageCount = async (file) => {
    setIsReadingPdf(true);
    try {
      const count = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = function (e) {
          const arr = new Uint8Array(e.target.result);
          // Scan first 4MB for PDF metadata
          const len = Math.min(arr.length, 4 * 1024 * 1024);
          let binary = '';
          // Fast conversion in chunks
          const chunkSize = 65536;
          for (let i = 0; i < len; i += chunkSize) {
            const chunk = arr.subarray(i, Math.min(i + chunkSize, len));
            binary += String.fromCharCode.apply(null, chunk);
          }

          const countRegex = /\/Count\s+(\d+)/g;
          let match;
          let maxPages = 1;
          while ((match = countRegex.exec(binary)) !== null) {
            const val = parseInt(match[1], 10);
            if (val > maxPages) {
              maxPages = val;
            }
          }
          resolve(maxPages);
        };
        reader.onerror = () => resolve(1);
        reader.readAsArrayBuffer(file.slice(0, 4 * 1024 * 1024));
      });
      setPageCount(count);
    } catch (err) {
      console.error('Error counting PDF pages', err);
      setPageCount(1);
    } finally {
      setIsReadingPdf(false);
    }
  };

  const handleFileSelect = async (file, type) => {
    if (type === 'image') {
      setOriginalImageFile(file);
      setStep(2); // Go to image editor
    } else {
      setSelectedFile(file);
      setOriginalImageFile(null);
      await getPdfPageCount(file);
      setStep(3); // Go to options
    }
  };

  const handleImageEditorComplete = async (pdfFile) => {
    setSelectedFile(pdfFile);
    setPageCount(1); // Client-generated PDF from image is always 1 page
    setStep(3); // Go to options
  };

  const calculateTotalPrice = () => {
    const bwRate = pricingRules?.bwRate ?? 2;
    const colorRate = pricingRules?.colorRate ?? 10;
    const doubleSidedDiscount = pricingRules?.doubleSidedDiscount ?? 0.5;

    let selectedPages = pageCount;
    if (printOptions.pagesRange === 'custom' && printOptions.customPages.trim()) {
      const parts = printOptions.customPages.split(',');
      const resolvedPages = new Set();
      for (let part of parts) {
        part = part.trim();
        if (/^\d+$/.test(part)) {
          const pNum = parseInt(part, 10);
          if (pNum >= 1 && pNum <= pageCount) resolvedPages.add(pNum);
        } else if (/^\d+-\d+$/.test(part)) {
          const [start, end] = part.split('-').map(Number);
          if (start <= end && start >= 1 && end <= pageCount) {
            for (let i = start; i <= end; i++) resolvedPages.add(i);
          }
        }
      }
      selectedPages = resolvedPages.size;
    }

    const perPageCost = printOptions.colorMode === 'color' ? colorRate : bwRate;
    const perPageDiscount = printOptions.duplex === 'double' ? doubleSidedDiscount : 0;
    const finalPerPageCost = Math.max(0.5, perPageCost - perPageDiscount);
    return selectedPages * printOptions.copies * finalPerPageCost;
  };

  const handleUploadAndProceed = async () => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('kioskId', kioskId);
      formData.append('colorMode', printOptions.colorMode);
      formData.append('duplex', printOptions.duplex);
      formData.append('copies', printOptions.copies);
      formData.append('pagesRange', printOptions.pagesRange === 'custom' ? printOptions.customPages : 'all');
      formData.append('price', calculateTotalPrice());

      const res = await fetch(`${getApiUrl()}/api/orders/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to upload document');
      }

      const uploadedOrder = await res.json();
      setOrder(uploadedOrder);
      setStep(4); // Go to Payment Screen
    } catch (err) {
      alert(err.message || 'Connection error with printing server.');
    } finally {
      setIsUploading(false);
    }
  };

  const handlePaymentSubmitted = async (method) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/orders/${order.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod: method }),
      });

      if (!res.ok) {
        throw new Error('Failed to update status.');
      }

      const data = await res.json();
      setOrder(data.order);
      setStep(5); // Go to tracking screen
    } catch (err) {
      alert('Failed to register payment on server.');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setOriginalImageFile(null);
    setPageCount(1);
    setPrintOptions({
      colorMode: 'bw',
      duplex: 'single',
      copies: 1,
      pagesRange: 'all',
      customPages: '',
    });
    setOrder(null);
    setStep(1);
  };

 

  return (
    <div className="flex flex-col items-center justify-center w-full px-0 sm:px-4 py-2 sm:py-6">
      {/* Step Info / Headline */}
      {step < 5 && (
        step === 1 ? (
          <div className="text-center mb-4 sm:mb-6 max-w-md px-4">
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/45 px-2.5 py-2 rounded-full tracking-wider">
              Scan2Print
            </span>
            <h1 className="text-4xl sm:text-5xl font-semibold text-slate-800 dark:text-white my-5 tracking-tight">
              Upload Document
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Upload a PDF or image file to get started.
            </p>
          </div>
        ) : (
          <div className="text-left w-full max-w-lg mx-auto mb-3 sm:mb-4 px-4 sm:px-0">
            <div className="flex-1 min-w-0">
              <h1 className="text-lg sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                {step === 2 && 'Adjust Image'}
                {step === 3 && 'Print Settings'}
                {step === 4 && 'Checkout & Pay'}
              </h1>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1 leading-none">
                {step === 2 && 'Position and crop image on A4.'}
                {step === 3 && 'Set colors, copies, and layout.'}
                {step === 4 && 'Pay the operator at the desk to print.'}
              </p>
            </div>
          </div>
        )
      )}

      {/* Main Steps Container */}
      <div className="w-full flex justify-center items-center">
        {step === 1 && (
          <div className="w-full">
            {isReadingPdf ? (
              <div className="flex flex-col items-center justify-center py-12">
                <svg className="animate-spin h-10 w-10 text-indigo-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-4">Reading document pages...</p>
              </div>
            ) : (
              <FileUploader onFileSelect={handleFileSelect} selectedFile={selectedFile} />
            )}
          </div>
        )}

        {step === 2 && originalImageFile && (
          <ImageEditor
            imageFile={originalImageFile}
            onComplete={handleImageEditorComplete}
            onCancel={() => {
              setOriginalImageFile(null);
              setStep(1);
            }}
          />
        )}

        {step === 3 && selectedFile && (
          <div className="w-full max-w-lg space-y-4 px-3 sm:px-0">
            <PrintOptionsForm
              options={printOptions}
              onChange={setPrintOptions}
              pageCount={pageCount}
              pricingRules={pricingRules}
            />

            <div className="flex gap-3 mt-4">
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  if (originalImageFile) {
                    setStep(2); // Go back to image editor
                  } else {
                    setSelectedFile(null);
                    setStep(1); // Go back to file uploader
                  }
                }}
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={handleUploadAndProceed}
                loading={isUploading}
              >
                Proceed to Payment <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && selectedFile && (
          <PaymentScreen
            amount={calculateTotalPrice()}
            orderId={order?.id}
            selectedFile={selectedFile}
            printOptions={printOptions}
            pageCount={pageCount}
            pricingRules={pricingRules}
            onPaymentSubmitted={handlePaymentSubmitted}
            onBack={() => setStep(3)}
          />
        )}

        {step === 5 && order && (
          <OrderConfirmation order={order} onReset={handleReset} />
        )}
      </div>
    </div>
  );
}
