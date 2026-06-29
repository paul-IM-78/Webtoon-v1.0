export interface WatchdogSettings {
  staleThresholdMinutes: number;
  retryingExtraMinutes: number;
  scanLimit: number;
}

export interface RetryPolicySettings {
  maxRetries: number;
  bullmqAttempts: number;
  backoffInitialDelayMs: number;
}

export interface AlertRuleSettings {
  autoCreateAlerts: boolean;
  solanaFailureSeverity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  solanaRetryingSeverity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  webhookFailureSeverity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface WebhookPolicySettings {
  retryFailedWebhooks: boolean;
  maxRetryAttempts: number;
  retryDelayMinutes: number;
  ignoredEventTypes: string[];
}

export interface OpsSettingsBundle {
  watchdog: WatchdogSettings;
  retryPolicy: RetryPolicySettings;
  alertRules: AlertRuleSettings;
  webhookPolicy: WebhookPolicySettings;
}

export const OPS_SETTING_DEFAULTS: OpsSettingsBundle = {
  watchdog: {
    staleThresholdMinutes: 10,
    retryingExtraMinutes: 5,
    scanLimit: 50,
  },
  retryPolicy: {
    maxRetries: 5,
    bullmqAttempts: 6,
    backoffInitialDelayMs: 3000,
  },
  alertRules: {
    autoCreateAlerts: true,
    solanaFailureSeverity: 'CRITICAL',
    solanaRetryingSeverity: 'HIGH',
    webhookFailureSeverity: 'HIGH',
  },
  webhookPolicy: {
    retryFailedWebhooks: false,
    maxRetryAttempts: 3,
    retryDelayMinutes: 10,
    ignoredEventTypes: [],
  },
};

export type OpsSettingKey = keyof OpsSettingsBundle;
