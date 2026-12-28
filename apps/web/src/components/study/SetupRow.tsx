import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Sheet } from '../Sheet';

interface SetupRowProps {
  icon: ReactNode;
  title: string;
  /** What is chosen now. */
  value: string;
  onClick: () => void;
}

/** A choice of the setup screen: shows it and opens its sheet. */
export function SetupRow({ icon, title, value, onClick }: SetupRowProps) {
  return (
    <button type="button" className="study-row" aria-haspopup="dialog" onClick={onClick}>
      <span className="study-row-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="grow">
        <span className="study-row-title">{title}</span>
        <span className="study-row-value muted">{value}</span>
      </span>
      <ChevronRight size={18} className="muted" aria-hidden />
    </button>
  );
}

interface SetupSheetProps {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

/** A titled sheet that takes the keyboard focus and gives it back when it closes. */
export function SetupSheet({ title, onClose, className = '', children }: SetupSheetProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    heading.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  return (
    <Sheet label={title} onClose={onClose}>
      <div className={`study-sheet ${className}`}>
        <h2 ref={heading} tabIndex={-1} className="study-sheet-title">
          {title}
        </h2>
        {children}
      </div>
    </Sheet>
  );
}
