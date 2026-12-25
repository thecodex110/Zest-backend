'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';
import { MessageTemplate } from '@/types';
import { Step1ChooseTemplate } from '@/components/broadcasts/step1-choose-template';
import { Step2SelectAudience } from '@/components/broadcasts/step2-select-audience';
import { Step3Personalize } from '@/components/broadcasts/step3-personalize';
import { Step4ScheduleSend } from '@/components/broadcasts/step4-schedule-send';
import { useBroadcastSending } from '@/hooks/use-broadcast-sending';
import type { AudienceConfig } from '@/lib/broadcast-audience';
import {
  BROADCAST_WIZARD_STEPS,
  getBroadcastWizardStepMeta,
} from '@/lib/broadcasts/wizard-helpers';
import { EASING, TRANSITION, useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

const steps = BROADCAST_WIZARD_STEPS.map((key) => ({ key, label: key }));

export default function NewBroadcastPage() {
  const router = useRouter();
  const t = useTranslations('Broadcasts.new');
  const { accountId } = useAuth();
  const { createAndSendBroadcast, isProcessing, progress } = useBroadcastSending();

  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const reducedMotion = useReducedMotion();

  function goToStep(nextStep: number) {
    setDirection(nextStep >= currentStep ? 1 : -1);
    setCurrentStep(nextStep);
  }

  const activeKey = BROADCAST_WIZARD_STEPS[currentStep] ?? 'template';
  const wizardMeta = getBroadcastWizardStepMeta(activeKey);
  const [template, setTemplate] = useState<MessageTemplate | null>(null);
  const [audience, setAudience] = useState<AudienceConfig>({ type: 'all' });
  const [variables, setVariables] = useState<
    Record<string, { type: 'static' | 'field' | 'custom_field'; value: string }>
  >({});
  const [headerMediaUrl, setHeaderMediaUrl] = useState('');
  const [name, setName] = useState('');

  async function handleSend() {
    if (!template) return;

    try {
      const { broadcastId, interruption } = await createAndSendBroadcast({
        name,
        template,
        audience: {
          type: audience.type,
          tagIds: audience.tagIds,
          customField: audience.customField,
          csvContacts: audience.csvContacts,
          excludeTagIds: audience.excludeTagIds,
          countryCode: audience.countryCode,
        },
        variables,
        headerMediaUrl,
      });
      if (interruption === 'lease_lost') toast.warning(t('toastSendTakenOver'));
      if (interruption === 'lease_error') toast.error(t('toastSendInterrupted'));
      router.push(`/broadcasts/${broadcastId}`);
    } catch (err) {
      // Previously swallowed with console.error — the wizard would
      // just no-op, leaving the user confused. Surface the reason.
      const message = err instanceof Error ? err.message : t('broadcastFailed');
      console.error('Broadcast failed:', err);
      toast.error(message);
    }
  }

  /**
   * Writes a draft broadcast row — no recipients, no sending. The user
   * can revisit it via the list page to finish the flow later. We
   * don't persist the in-progress audience/variable config here
   * because the current schema doesn't carry it past `audience_filter`
   * and `template_variables`; those are enough for the user to
   * recognize the draft but not to exactly round-trip into the wizard.
   * A full resume-draft UX is a future polish.
   */
  async function handleSaveDraft() {
    if (!template || !name.trim()) {
      toast.error(t('toastGiveName'));
      return;
    }
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      toast.error(t('toastNotSignedIn'));
      return;
    }
    if (!accountId) {
      toast.error(t('toastNotLinked'));
      return;
    }

    const { error } = await supabase.from('broadcasts').insert({
      user_id: user.id,
      account_id: accountId,
      name: name.trim(),
      template_name: template.name,
      template_language: template.language ?? 'en_US',
      template_variables: variables,
      audience_filter: {
        type: audience.type,
        tagIds: audience.tagIds,
        countryCode: audience.countryCode,
      },
      status: 'draft',
      total_recipients: 0,
      sent_count: 0,
      delivered_count: 0,
      read_count: 0,
      replied_count: 0,
      failed_count: 0,
    });

    if (error) {
      toast.error(t('toastFailedDraft', { error: error.message }));
      return;
    }
    toast.success(t('toastDraftSaved'));
    router.push('/broadcasts');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('subtitle')}
        </p>
      </div>

      {/* Step Indicator */}
      <div className="relative" aria-label={t('title')}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="relative flex flex-1 items-center justify-between">
            <div
              className="pointer-events-none absolute top-4 right-4 left-4 h-0.5 rounded-full bg-muted"
              aria-hidden="true"
            >
              <motion.div
                className="h-full w-full origin-left rounded-full bg-primary"
                initial={false}
                animate={{ scaleX: wizardMeta.progressScaleX }}
                transition={reducedMotion ? { duration: 0 } : TRANSITION.base}
              />
            </div>

            {steps.map((step, index) => {
              const status = wizardMeta.statuses[index];
              const isActive = status === 'current';
              const isCompleted = status === 'completed';

              return (
                <div
                  key={step.key}
                  className="relative z-10 flex items-center gap-2 bg-background pr-2 last:pr-0 sm:px-2"
                >
                  <div
                    aria-current={isActive ? 'step' : undefined}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors',
                      isCompleted
                        ? 'bg-primary text-primary-foreground'
                        : isActive
                          ? 'border-2 border-primary bg-background text-primary'
                          : 'border border-border bg-surface-muted text-muted-foreground',
                    )}
                  >
                    {isCompleted ? (
                      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                        <motion.path
                          d="M3.5 8.5 6.5 11.5 12.5 5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reducedMotion ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { duration: 0.22, ease: EASING.emphasizedOut }
                          }
                        />
                      </svg>
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={cn(
                      'hidden text-sm font-medium sm:block',
                      isActive
                        ? 'text-foreground'
                        : isCompleted
                          ? 'text-primary'
                          : 'text-muted-foreground',
                    )}
                  >
                    {t(`steps.${step.label}`)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step Content */}
      <div className="relative min-h-[400px] overflow-x-clip">
        <div
          className="transition-opacity duration-200"
          style={{
            opacity: isProcessing ? 0.6 : 1,
            pointerEvents: isProcessing ? 'none' : 'auto',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentStep}
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * 16 }
              }
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * -16 }
              }
              transition={reducedMotion ? TRANSITION.instant : TRANSITION.base}
            >
              {currentStep === 0 && (
                <Step1ChooseTemplate
                  selectedTemplate={template}
                  onSelect={setTemplate}
                  onNext={() => goToStep(1)}
                  onBack={() => router.push('/broadcasts')}
                />
              )}
              {currentStep === 1 && (
                <Step2SelectAudience
                  audience={audience}
                  onUpdate={setAudience}
                  onNext={() => goToStep(2)}
                  onBack={() => goToStep(0)}
                />
              )}
              {currentStep === 2 && template && (
                <Step3Personalize
                  template={template}
                  variables={variables}
                  onUpdate={setVariables}
                  headerMediaUrl={headerMediaUrl}
                  onHeaderMediaUrlChange={setHeaderMediaUrl}
                  onNext={() => goToStep(3)}
                  onBack={() => goToStep(1)}
                />
              )}
              {currentStep === 3 && template && (
                <Step4ScheduleSend
                  name={name}
                  onNameChange={setName}
                  template={template}
                  audience={audience}
                  onSend={handleSend}
                  onSaveDraft={handleSaveDraft}
                  onBack={() => goToStep(2)}
                  isProcessing={isProcessing}
                  progress={progress}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
