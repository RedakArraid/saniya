import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/format';

export function Stepper({
  currentStep,
}: {
  currentStep: 1 | 2 | 3;
}) {
  const steps = [
    { num: 1, label: 'Livraison' },
    { num: 2, label: 'Paiement' },
    { num: 3, label: 'Confirmation' },
  ];

  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const isCompleted = currentStep > step.num;
          const isActive = currentStep === step.num;
          return (
            <React.Fragment key={step.num}>
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition',
                    isCompleted || isActive
                      ? 'bg-green text-white'
                      : 'border border-border bg-beige text-brown/60',
                  )}
                >
                  {isCompleted ? <Check className="h-4 w-4" strokeWidth={1.5} /> : step.num}
                </div>
                <span
                  className={cn(
                    'text-xs font-medium sm:text-sm',
                    isCompleted || isActive ? 'text-brown font-semibold' : 'text-brown/60',
                  )}
                >
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    'mx-2 -mt-5 h-0.5 flex-1 rounded-full',
                    currentStep > step.num ? 'bg-green' : 'bg-border',
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
