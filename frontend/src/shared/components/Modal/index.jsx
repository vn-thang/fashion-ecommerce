import { useEffect } from 'react';

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  footer,
  size = 'lg',
  className = ''
}) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    '2xl': "max-w-6xl",
    '3xl': "max-w-7xl",
     full: "max-w-[1500px]"
  };

  return (
    <div className="fixed inset-0 z-[9999] overflow-y-auto overscroll-contain">
      
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity cursor-pointer" 
        onClick={onClose} 
      />
      <div className="flex min-h-full items-center justify-center p-3 text-center pointer-events-none sm:p-4">
        <div className={`relative z-10 pointer-events-auto flex max-h-[calc(100dvh-1.5rem)] w-full ${sizeClasses[size] || sizeClasses.lg} ${className} transform flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white text-left align-middle shadow-2xl transition-all animate-scaleUp sm:max-h-[calc(100vh-2rem)]`}>
          
          <div className="flex shrink-0 items-center justify-between border-b border-gray-150 bg-slate-50/70 px-4 py-3 sm:px-6 sm:py-4">
            <h3 className="text-base font-bold tracking-wide text-slate-800 sm:text-lg">{title}</h3>
            <button 
              onClick={onClose} 
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700 transition-colors outline-none"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
            {children}
          </div>

          {footer && (
            <div className="flex shrink-0 flex-col gap-2 border-t border-gray-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:justify-end sm:gap-3 sm:px-6 sm:py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Modal;