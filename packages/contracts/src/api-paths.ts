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
  // P3 seller fulfilment
  seller: {
    orderItemReady: '/seller/order-items/:id/ready',
    orderItemFlagUnavailable: '/seller/order-items/:id/flag-unavailable',
  },
  // P3 rider
  rider: {
    availability: '/rider/availability',
    tasks: '/rider/tasks',
    task: '/rider/tasks/:id',
    taskAccept: '/rider/tasks/:id/accept',
    taskStatus: '/rider/tasks/:id/status',
    taskPod: '/rider/tasks/:id/pod',
    taskFail: '/rider/tasks/:id/fail',
    codSummary: '/rider/cod/summary',
    earnings: '/rider/earnings',
  },
} as const;
