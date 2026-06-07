export const PATHS = {
  health: '/health',
  config: '/config',
  i18n: '/i18n/:locale/:namespace',
  auth: {
    register: '/auth/register',
    login: '/auth/login',
    otpVerify: '/auth/otp/verify',
    otpResend: '/auth/otp/resend',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    forgot: '/auth/password/forgot',
    reset: '/auth/password/reset',
    firstPassword: '/auth/first-password',
  },
  me: '/me',
  meLanguage: '/me/language',
  meAddresses: '/me/addresses',
} as const;
