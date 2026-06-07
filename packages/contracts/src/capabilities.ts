export const CAPABILITY = [
  'browse_catalogue',
  'place_order',
  'manage_own_products',
  'confirm_ready',
  'fulfil_tasks',
  'warehouse_ops',
  'approve_seller',
  'authorise_refund',
  'resolve_dispute',
  'approve_payout',
  'configure_settings',
  'manage_promos',
  'manage_categories',
  'manage_banners',
  'manual_order_override',
  'view_audit_log',
  'reconcile_cod',
  'takedown_review',
] as const;

export type Capability = (typeof CAPABILITY)[number];

// Default role→capability map (super_admin gets all; sub_admin gets scoped rows)
export const ROLE_CAPABILITIES: Record<string, Capability[]> = {
  guest: ['browse_catalogue'],
  buyer: ['browse_catalogue', 'place_order'],
  seller: ['manage_own_products', 'confirm_ready'],
  rider: ['fulfil_tasks'],
  warehouse: ['warehouse_ops', 'reconcile_cod'],
  sub_admin: [], // granted per-row via sub_admin_permissions
  super_admin: [], // RolesGuard treats super_admin as wildcard
};
