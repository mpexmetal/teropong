"use client";

interface ToastProps {
  message: string;
  isError: boolean;
  show: boolean;
}

export default function Toast({ message, isError, show }: ToastProps) {
  return (
    <div
      className={`fixed right-[30px] top-[30px] z-[1000] min-w-[250px] bg-[#1e293b] text-white text-center rounded-lg p-4 text-[0.95rem] shadow-[0_10px_15px_-3px_rgba(0,0,0,0.3)] border-l-4 transition-all duration-300 ease-in-out ${
        show ? "translate-x-0" : "translate-x-[120%]"
      }`}
      style={{ borderLeftColor: isError ? "#ef4444" : "#6366f1" }}
    >
      {message}
    </div>
  );
}
