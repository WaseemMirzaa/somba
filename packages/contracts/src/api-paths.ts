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
  // P3 warehouse
  warehouse: {
    inbound: '/warehouse/inbound',
    dashboard: '/warehouse/dashboard',
    receive: '/warehouse/receive',
    sort: '/warehouse/sort',
    batches: '/warehouse/batches',
    batchDispatch: '/warehouse/batches/:id/dispatch',
    batchReassignRider: '/warehouse/batches/:id/reassign-rider',
    taskReschedule: '/warehouse/tasks/:id/reschedule',
    returns: '/warehouse/returns',
    returnDisposition: '/warehouse/returns/:id/disposition',
    codRemittances: '/warehouse/cod/remittances',
    codRemittanceReconcile: '/warehouse/cod/remittances/:id/reconcile',
  },
  // P3 returns (buyer)
  returns: {
    create: '/returns',
    get: '/returns/:id',
  },
  // P3 admin
  admin: {
    returnsResolve: '/admin/returns/:id/resolve',
    returns: '/admin/returns',
    ordersOverride: '/admin/orders/:id/override',
    codRemittances: '/admin/cod/remittances',
  },
} as const;
