export const permissions = [
  { code: 'support.read', description: 'View customer directory, cases and follow-ups' },
  { code: 'support.manage', description: 'Manage customer support cases and follow-ups' },
  { code: 'vehicles.read', description: 'View vehicle inventory' },
  { code: 'vehicles.manage', description: 'Create and manage vehicle inventory' },
  { code: 'leads.read', description: 'View customer leads' },
  { code: 'leads.manage', description: 'Manage customer leads' },
  { code: 'sell_requests.read', description: 'View vehicle sell requests' },
  { code: 'sell_requests.manage', description: 'Manage vehicle sell requests' },
  { code: 'import_requests.read', description: 'View vehicle import requests' },
  { code: 'import_requests.manage', description: 'Manage vehicle import requests' },
  { code: 'blog.read', description: 'View blog administration records' },
  { code: 'blog.manage', description: 'Create and manage blog content' },
  { code: 'users.read', description: 'View staff users and roles' },
  { code: 'users.manage', description: 'Manage staff users and roles' },
  { code: 'settings.read', description: 'View platform settings' },
  { code: 'settings.manage', description: 'Manage platform settings' },
] as const;

const allPermissionCodes = permissions.map(({ code }) => code);

export const roles = [
  {
    code: 'super_admin',
    name: 'Super Admin',
    permissionCodes: allPermissionCodes,
  },
  {
    code: 'sales_admin_staff',
    name: 'Sales/Admin Staff',
    permissionCodes: [
      'support.read',
      'support.manage',
      'vehicles.read',
      'vehicles.manage',
      'leads.read',
      'leads.manage',
      'sell_requests.read',
      'sell_requests.manage',
      'import_requests.read',
      'import_requests.manage',
    ],
  },
  {
    code: 'content_admin',
    name: 'Content Admin',
    permissionCodes: ['blog.read', 'blog.manage'],
  },
] as const;

export const documentTypes = [
  { code: 'customs_clearance', label: 'Customs Clearance' },
  { code: 'registration', label: 'Registration' },
  { code: 'vehicle_licence', label: 'Vehicle Licence' },
  { code: 'proof_of_ownership', label: 'Proof of Ownership' },
  { code: 'purchase_invoice', label: 'Purchase Invoice' },
  { code: 'roadworthiness', label: 'Roadworthiness' },
  { code: 'insurance', label: 'Insurance' },
  { code: 'inspection_report', label: 'Inspection Report' },
  { code: 'service_history', label: 'Service History' },
  { code: 'other_supporting_documents', label: 'Other Supporting Documents' },
] as const;

export const blogCategories = [
  { name: 'Buying Guides', slug: 'buying-guides' },
  { name: 'Selling Guides', slug: 'selling-guides' },
  { name: 'Importation', slug: 'importation' },
  { name: 'Car Reviews', slug: 'car-reviews' },
  { name: 'Maintenance Tips', slug: 'maintenance-tips' },
  { name: 'Automotive News', slug: 'automotive-news' },
  { name: 'Boss Dealer Updates', slug: 'boss-dealer-updates' },
] as const;

export const salesPermissionPrefixes = [
  'support.',
  'vehicles.',
  'leads.',
  'sell_requests.',
  'import_requests.',
] as const;
