export type AppRole = 'admin' | 'manager' | 'asset' | 'audit' | 'accountant' | 'user' | 'it';

export interface RoleMenuItem {
  group: string;
  items: {
    label: string;
    href?: string;
    subItems?: { href: string; label: string }[];
  }[];
}

export const RBAC_MENU_STRUCTURE: RoleMenuItem[] = [
  {
    group: 'Intelligence',
    items: [
      {
        label: 'Dashboards',
        subItems: [
          { href: '/asset/dashboard-a', label: 'Assets (D-A)' },
          { href: '/', label: 'Inventory (D-I)' },
          { href: '/dashboard/d-s', label: 'Spares (D-S)' },
        ],
      },
    ],
  },
  {
    group: 'Inventory',
    items: [
      {
        label: 'Assets',
        subItems: [
          { href: '/asset', label: 'All Assets' },
          { href: '/asset/licenses', label: 'Licenses' },
          { href: '/asset/disposal', label: 'Disposal' },
          { href: '/asset/scan-barcode', label: 'Labeling Hub (QR)' },
        ],
      },
      { label: 'Inventory', href: '/inventory', subItems: [] },
      { label: 'Spare Parts', href: '/catalog', subItems: [] },
    ],
  },
  {
    group: 'Operational Flow',
    items: [
      {
        label: 'Transactions',
        subItems: [
          { href: '/receive', label: 'Receive / Returns' },
          { href: '/issue', label: 'Issue / Checkout' },
          { href: '/movement', label: 'Movement Log' },
        ],
      },
      {
        label: 'Purchasing',
        subItems: [
          { href: '/requests', label: 'Purchase Requests' },
          { href: '/order', label: 'Purchase Orders' },
        ],
      },
      { label: 'Site Transfer', href: '/transfer', subItems: [] },
    ],
  },
  {
    group: 'System Governance',
    items: [
      {
        label: 'Data Manage',
        subItems: [
          { href: '/data-manage/types/a-types', label: 'Types' },
          { href: '/data-manage/categories', label: 'Categories' },
          { href: '/data-manage/groups', label: 'Groups' },
          { href: '/data-manage/locations', label: 'Locations' },
          { href: '/data-manage/departments', label: 'Departments' },
          { href: '/data-manage/projects', label: 'Projects' },
          { href: '/data-manage/floors', label: 'Floors' },
          { href: '/data-manage/employees', label: 'Employees' },
          { href: '/data-manage/suppliers', label: 'Suppliers' },
          { href: '/data-manage/colors', label: 'Colors' },
        ],
      },
      {
        label: 'Reports Hub',
        subItems: [
          { href: '/reports/activity', label: 'Activity Report' },
          { href: '/reports/asset-report', label: 'Asset Report' },
          { href: '/reports/spare-parts', label: 'Spare Parts Report' },
          { href: '/reports/depreciation', label: 'Depreciation' },
          { href: '/reports/inventory', label: 'Inventory Report' },
          { href: '/reports/inspections', label: 'Inspection Report' },
        ],
      },
      { label: 'Inspections', href: '/inspections', subItems: [] },
    ],
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<AppRole, { menu_key: string; sub_menu_href: string | null }[]> = {
  admin: [],
  manager: [
    { menu_key: 'Dashboards', sub_menu_href: '/asset/dashboard-a' },
    { menu_key: 'Dashboards', sub_menu_href: '/' },
    { menu_key: 'Dashboards', sub_menu_href: '/dashboard/d-s' },
    { menu_key: 'Assets', sub_menu_href: '/asset' },
    { menu_key: 'Inventory', sub_menu_href: null },
    { menu_key: 'Spare Parts', sub_menu_href: null },
    { menu_key: 'Transactions', sub_menu_href: '/movement' },
    { menu_key: 'Purchasing', sub_menu_href: '/requests' },
    { menu_key: 'Purchasing', sub_menu_href: '/order' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/activity' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/inventory' },
  ],
  asset: [
    { menu_key: 'Dashboards', sub_menu_href: '/asset/dashboard-a' },
    { menu_key: 'Assets', sub_menu_href: '/asset' },
    { menu_key: 'Assets', sub_menu_href: '/asset/licenses' },
    { menu_key: 'Assets', sub_menu_href: '/asset/disposal' },
    { menu_key: 'Assets', sub_menu_href: '/asset/scan-barcode' },
    { menu_key: 'Inventory', sub_menu_href: null },
    { menu_key: 'Spare Parts', sub_menu_href: null },
    { menu_key: 'Inspections', sub_menu_href: null },
  ],
  accountant: [
    { menu_key: 'Dashboards', sub_menu_href: '/' },
    { menu_key: 'Purchasing', sub_menu_href: '/order' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/depreciation' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/inventory' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/spare-parts' },
  ],
  audit: [
    { menu_key: 'Dashboards', sub_menu_href: '/' },
    { menu_key: 'Transactions', sub_menu_href: '/movement' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/activity' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/asset-report' },
    { menu_key: 'Reports Hub', sub_menu_href: '/reports/inventory' },
  ],
  it: [
    { menu_key: 'Dashboards', sub_menu_href: '/' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/types/a-types' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/categories' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/groups' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/locations' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/departments' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/projects' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/floors' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/employees' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/suppliers' },
    { menu_key: 'Data Manage', sub_menu_href: '/data-manage/colors' },
  ],
  user: [],
};
