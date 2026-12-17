'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { logger } from '@/lib/logger';
import { STORAGE_KEYS } from '@/lib/storage-keys';
import { useI18n } from '@/contexts/I18nContext';

interface StrategyOverviewStepProps {
  onNext: () => void;
  onSkip: () => void;
  onBack?: () => void;
}

const getRiskColor = (id: string) => {
  if (id === 'conservative') return 'bg-green-500/20 text-green-400 border-green-500/30';
  if (id === 'balanced') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
  return 'bg-red-500/20 text-red-400 border-red-500/30';
};

export default function StrategyOverviewStep({ onNext, onSkip, onBack }: StrategyOverviewStepProps) {
  const { messages } = useI18n();
  const t = messages?.onboardingSteps?.strategyOverview;

  const [selectedStrategy, setSelectedStrategy] = useState<string>('balanced');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const strategies = [
    {
      id: 'conservative',
      name: t?.strategies?.conservative?.name ?? 'Conservative',
      description: t?.strategies?.conservative?.description ?? 'Lower risk, steady returns',
      risk: t?.strategies?.conservative?.risk ?? 'Low',
      expectedReturn: t?.strategies?.conservative?.expectedReturn ?? '5-8% annually',
      features: t?.strategies?.conservative?.features ?? ['Stable assets', 'Low volatility', 'Capital preservation'],
      recommended: false
    },
    {
      id: 'balanced',
      name: t?.strategies?.balanced?.name ?? 'Balanced',
      description: t?.strategies?.balanced?.description ?? 'Moderate risk with growth potential',
      risk: t?.strategies?.balanced?.risk ?? 'Medium',
      expectedReturn: t?.strategies?.balanced?.expectedReturn ?? '8-15% annually',
      features: t?.strategies?.balanced?.features ?? ['Diversified portfolio', 'Regular rebalancing', 'Growth & income'],
      recommended: true
    },
    {
      id: 'aggressive',
      name: t?.strategies?.aggressive?.name ?? 'Aggressive',
      description: t?.strategies?.aggressive?.description ?? 'Higher risk for maximum returns',
      risk: t?.strategies?.aggressive?.risk ?? 'High',
      expectedReturn: t?.strategies?.aggressive?.expectedReturn ?? '15-25% annually',
      features: t?.strategies?.aggressive?.features ?? ['High-growth assets', 'Active management', 'Maximum upside'],
      recommended: false
    }
  ];

  const handleContinue = async () => {
    setIsSaving(true);
    setSaveError(false);
    
    try {
      // Simulate saving strategy preference
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Save to localStorage for persistence
      localStorage.setItem(STORAGE_KEYS.ONBOARDING_USER_STRATEGY, selectedStrategy);
      
      onNext();
    } catch (error) {
      logger.error('Failed to save strategy:', error);
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">
          {t?.title ?? 'Choose Your Investment Strategy'}
        </h2>
        <p className="text-slate-400 max-w-md mx-auto">
          {t?.description ?? 'Select a strategy that matches your risk tolerance and financial goals. You can change this anytime.'}
        </p>
      </div>

      {/* Strategy Cards */}
      <div className="grid gap-4 max-w-4xl mx-auto">
        {strategies.map((strategy) => (
          <div
            key={strategy.id}
            className={`
              relative border-2 rounded-xl p-5 cursor-pointer transition-all duration-200
              ${selectedStrategy === strategy.id 
                ? 'border-green-500 bg-green-500/10' 
                : 'border-white/10 bg-white/5 hover:bg-white/10'
              }
            `}
            onClick={() => setSelectedStrategy(strategy.id)}
            role="button"
            tabIndex={0}
            aria-pressed={selectedStrategy === strategy.id}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedStrategy(strategy.id);
              }
            }}
          >
            {strategy.recommended && (
              <div className="absolute top-3 right-3">
                <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs font-medium rounded-full">
                  {t?.recommended ?? 'Recommended'}
                </span>
              </div>
            )}
            
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-lg font-semibold text-white">{strategy.name}</h3>
                  <span className={`px-2 py-1 text-xs font-medium rounded border ${getRiskColor(strategy.id)}`}>
                    {strategy.risk} {t?.riskSuffix ?? 'Risk'}
                  </span>
                </div>
                <p className="text-slate-400 mb-3">{strategy.description}</p>
                
                <div className="mb-3">
                  <span className="text-sm font-medium text-green-400">
                    {t?.expectedPrefix ?? 'Expected:'} {strategy.expectedReturn}
                  </span>
                </div>
                
                <div className="space-y-1">
                  {strategy.features.map((feature, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm text-slate-300">
                      <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      {feature}
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="flex-shrink-0">
                <div className="w-6 h-6 rounded-full border-2 border-slate-400 flex items-center justify-center">
                  {selectedStrategy === strategy.id && (
                    <div className="w-3 h-3 bg-green-500 rounded-full" />
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Strategy Details */}
      <div className="max-w-4xl mx-auto">
        <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-blue-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="font-medium text-white mb-1">
                {t?.infoTitle ?? 'Strategy Information'}
              </h4>
              <p className="text-sm text-slate-300">
                {t?.infoDescription ?? 'Your chosen strategy will determine how your funds are allocated across different assets. You can adjust your strategy or switch to a different one at any time from your dashboard.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-4xl mx-auto">
        <Button
          onClick={handleContinue}
          disabled={isSaving}
          className="flex-1 sm:flex-initial min-w-[140px]"
        >
          {isSaving ? (
            <span className="flex items-center gap-2">
              <Spinner />
              {t?.savingButton ?? 'Saving...'}
            </span>
          ) : (
            t?.continueButton ?? 'Continue with Strategy'
          )}
        </Button>
        
        <Button variant="secondary" onClick={onSkip}>
          {t?.skipButton ?? 'Decide Later'}
        </Button>
      </div>

      {/* Storage Error Feedback */}
      {saveError && (
        <div className="max-w-4xl mx-auto">
          <div role="alert" className="p-4 bg-red-500/20 border border-red-500/30 rounded-lg">
            <div className="flex items-start gap-2 text-red-400">
              <svg className="w-5 h-5 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <p className="font-medium mb-1">
                  {t?.storageErrorTitle ?? 'Could not save your strategy preference.'}
                </p>
                <p className="text-sm text-slate-300 mb-3">
                  {t?.storageErrorDescription ??
                    'Your browser blocked local storage. You can try again or continue to the next step — your selection is kept for this session.'}
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => { setSaveError(false); handleContinue(); }}
                    disabled={isSaving}
                  >
                    {t?.storageErrorRetry ?? 'Try again'}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => { setSaveError(false); onNext(); }}
                  >
                    {t?.storageErrorContinue ?? 'Continue anyway'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Additional Info */}
      <div className="text-center max-w-4xl mx-auto">
        <p className="text-sm text-slate-400">
          Not sure which strategy to choose?{' '}
          <Link href="/help" className="text-green-400 hover:text-green-300 underline">
            Take our risk assessment quiz
          </Link>
          {t?.footerPrompt ?? 'Not sure which strategy to choose?'}{' '}
          <button className="text-green-400 hover:text-green-300 underline">
            {t?.quizLink ?? 'Take our risk assessment quiz'}
          </button>
        </p>
      </div>
    </div>
  );
}
