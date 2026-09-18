'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { AppRole } from '@/contexts/RoleContext';
import {
  Plus,
  Save,
  Pencil,
  Trash2,
  Shield,
  Users,
  Loader2,
  UserPlus,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
} from 'lucide-react';

// ── Menu structure for permission assignment ────────────────────
// Must match navGroups from AppLayout exactly
const allMenuItems = [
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

const ROLES: { value: AppRole; label: string; color: string }[] = [
  { value: 'admin', label: 'Admin', color: 'bg-red-100 text-red-700 border-red-200' },
  { value: 'manager', label: 'Manager', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  { value: 'asset', label: 'Asset', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'audit', label: 'Audit', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { value: 'accountant', label: 'Accountant', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { value: 'it', label: 'IT', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  { value: 'user', label: 'User', color: 'bg-slate-100 text-slate-700 border-slate-200' },
];

interface UserRole {
  id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
}

interface PermissionEntry {
  menu_key: string;
  sub_menu_href: string | null;
  can_access: boolean;
}

export function UserManagementForm() {
  const { toast } = useToast();
  const { t } = useLanguage();

  // ── State ──
  const [users, setUsers] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add/Edit user dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRole | null>(null);
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formRole, setFormRole] = useState<AppRole>('user');
  const [formActive, setFormActive] = useState(true);

  // Permissions dialog
  const [permDialogOpen, setPermDialogOpen] = useState(false);
  const [permRole, setPermRole] = useState<AppRole | null>(null);
  const [permEntries, setPermEntries] = useState<PermissionEntry[]>([]);
  const [permLoading, setPermLoading] = useState(false);
  const [permSaving, setPermSaving] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Delete confirmation
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserRole | null>(null);

  // ── Fetch users ──
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/rbac/users');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch users');
      }
      setUsers((data.users || []) as UserRole[]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // ── Open Add User dialog ──
  const openAddDialog = () => {
    setEditingUser(null);
    setFormEmail('');
    setFormPassword('');
    setFormDisplayName('');
    setFormRole('user');
    setFormActive(true);
    setDialogOpen(true);
  };

  // ── Open Edit User dialog ──
  const openEditDialog = (user: UserRole) => {
    setEditingUser(user);
    setFormEmail(user.email);
    setFormPassword('');
    setFormDisplayName(user.display_name || '');
    setFormRole(user.role);
    setFormActive(user.is_active);
    setDialogOpen(true);
  };

  // ── Save User (Create or Update) ──
  const handleSaveUser = async () => {
    if (!formEmail.trim()) {
      toast({ title: 'Error', description: 'Email or User Name is required.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        // Update existing user role
        const res = await fetch('/api/rbac/users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingUser.id || editingUser.user_id,
            role: formRole,
            is_active: formActive,
            displayName: formDisplayName.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update user');

        toast({ title: 'User Updated', description: `${formEmail} has been updated.` });
      } else {
        // Create new user
        const res = await fetch('/api/rbac/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formEmail.trim(),
            displayName: formDisplayName.trim(),
            role: formRole,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create user');

        toast({ title: 'User Created', description: `${formEmail} has been added as ${formRole}.` });
      }

      setDialogOpen(false);
      await fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  // ── Delete User ──
  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      const res = await fetch(`/api/rbac/users?id=${encodeURIComponent(deletingUser.id || deletingUser.user_id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to remove user');

      toast({ title: 'User Removed', description: `${deletingUser.email} has been removed.` });
      setDeleteDialogOpen(false);
      setDeletingUser(null);
      await fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  // ── Toggle user active status inline ──
  const toggleUserActive = async (user: UserRole) => {
    try {
      const res = await fetch('/api/rbac/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: user.id || user.user_id,
          is_active: !user.is_active,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to toggle status');

      await fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  // ── Open Permission Dialog for a Role ──
  const openPermissions = async (role: AppRole) => {
    setPermRole(role);
    setPermDialogOpen(true);
    setPermLoading(true);
    setExpandedGroups(new Set(allMenuItems.map(g => g.group)));

    try {
      const res = await fetch(`/api/rbac/permissions?role=${role}`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch permissions');

      setPermEntries((data.permissions || []) as PermissionEntry[]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setPermLoading(false);
    }
  };

  // ── Check if a menu/submenu is enabled in current permissions ──
  const isPermEnabled = (menuKey: string, subMenuHref?: string | null): boolean => {
    if (subMenuHref) {
      return permEntries.some(
        (p) => p.menu_key === menuKey && p.sub_menu_href === subMenuHref && p.can_access
      );
    }
    // For top-level: check if full menu access or all subs
    return permEntries.some((p) => p.menu_key === menuKey && p.can_access);
  };

  // ── Toggle a permission ──
  const togglePerm = (menuKey: string, subMenuHref: string | null) => {
    setPermEntries((prev) => {
      const existing = prev.find(
        (p) => p.menu_key === menuKey && p.sub_menu_href === subMenuHref
      );
      if (existing) {
        // Remove the specific entry
        let updated = prev.filter(
          (p) => !(p.menu_key === menuKey && p.sub_menu_href === subMenuHref)
        );
        // Also remove the top-level null entry if a sub-item was unchecked
        // (the null entry grants blanket access to all sub-items)
        if (subMenuHref !== null) {
          updated = updated.filter(
            (p) => !(p.menu_key === menuKey && p.sub_menu_href === null)
          );
        }
        return updated;
      } else {
        // Add it
        const updated = [...prev, { menu_key: menuKey, sub_menu_href: subMenuHref, can_access: true }];
        // If all sub-items for this menu are now checked, add the top-level entry too
        if (subMenuHref !== null) {
          const menuDef = allMenuItems.flatMap(g => g.items).find(i => i.label === menuKey);
          if (menuDef?.subItems && menuDef.subItems.length > 0) {
            const allChecked = menuDef.subItems.every(s =>
              s.href === subMenuHref || updated.some(p => p.menu_key === menuKey && p.sub_menu_href === s.href && p.can_access)
            );
            if (allChecked) {
              return [...updated, { menu_key: menuKey, sub_menu_href: null, can_access: true }];
            }
          }
        }
        return updated;
      }
    });
  };

  // ── Toggle all subs in a menu ──
  const toggleAllSubs = (menuKey: string, subItems: { href: string; label: string }[]) => {
    const allEnabled = subItems.every((s) =>
      permEntries.some((p) => p.menu_key === menuKey && p.sub_menu_href === s.href && p.can_access)
    );

    setPermEntries((prev) => {
      // Remove all existing entries for this menu_key
      const filtered = prev.filter((p) => p.menu_key !== menuKey);
      if (!allEnabled) {
        // Enable all subs + top-level
        const newEntries: PermissionEntry[] = [
          { menu_key: menuKey, sub_menu_href: null, can_access: true },
          ...subItems.map((s) => ({
            menu_key: menuKey,
            sub_menu_href: s.href,
            can_access: true,
          })),
        ];
        return [...filtered, ...newEntries];
      }
      return filtered;
    });
  };

  // ── Toggle a top-level menu (no subs) ──
  const toggleTopLevel = (menuKey: string) => {
    togglePerm(menuKey, null);
  };

  // ── Save permissions ──
  const handleSavePermissions = async () => {
    if (!permRole) return;
    setPermSaving(true);
    try {
      const res = await fetch('/api/rbac/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: permRole,
          permissions: permEntries,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save permissions');
      }

      toast({
        title: 'Permissions Saved',
        description: `Permissions for "${permRole}" role updated successfully.`,
      });
      setPermDialogOpen(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setPermSaving(false);
    }
  };

  const toggleGroupExpand = (group: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const getRoleBadge = (role: AppRole) => {
    const r = ROLES.find((r) => r.value === role);
    return (
      <Badge variant="outline" className={`text-[10px] font-bold uppercase tracking-wider border ${r?.color || ''}`}>
        {r?.label || role}
      </Badge>
    );
  };

  // ── Render ──
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {t('User Management')}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {t('Create users and manage their roles and menu permissions.')}
          </p>
        </div>
        <Button onClick={openAddDialog} className="gap-2">
          <UserPlus className="h-4 w-4" />
          {t('Add User')}
        </Button>
      </div>

      {/* Users Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Users className="h-10 w-10 mb-3 opacity-30" />
            <p className="font-medium">{t('No users found')}</p>
            <p className="text-sm">{t('Click "Add User" to create the first user.')}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('Email')}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('Display Name')}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('Role')}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 text-center">{t('Active')}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 text-center">{t('Permissions')}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 text-right">{t('Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} className="hover:bg-slate-50/50">
                  <TableCell className="font-medium text-sm">{user.email}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{user.display_name || '—'}</TableCell>
                  <TableCell>{getRoleBadge(user.role)}</TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={user.is_active}
                      onCheckedChange={() => toggleUserActive(user)}
                      disabled={user.role === 'admin'}
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    {user.role !== 'admin' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs h-8 rounded-lg"
                        onClick={() => openPermissions(user.role)}
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {t('Configure')}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">{t('Full Access')}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg hover:bg-slate-100"
                        onClick={() => openEditDialog(user)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {user.role !== 'admin' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => { setDeletingUser(user); setDeleteDialogOpen(true); }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* ── Add/Edit User Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editingUser ? <Pencil className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {editingUser ? t('Edit User') : t('Add New User')}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? t('Update user details and role assignment.')
                : t('Create a new user account with a role.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="user-email" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('Email')}
              </Label>
              <Input
                id="user-email"
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="user@company.com"
                disabled={!!editingUser}
                className="h-10"
              />
            </div>

            {!editingUser && (
              <div className="space-y-2">
                <Label htmlFor="user-password" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('Password')}
                </Label>
                <Input
                  id="user-password"
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="h-10"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="user-display-name" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('Display Name')}
              </Label>
              <Input
                id="user-display-name"
                value={formDisplayName}
                onChange={(e) => setFormDisplayName(e.target.value)}
                placeholder="John Doe"
                className="h-10"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('Role')}
              </Label>
              <Select value={formRole} onValueChange={(v) => setFormRole(v as AppRole)}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      <span className="flex items-center gap-2">
                        {r.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
              <div>
                <Label className="text-sm font-medium">{t('Active')}</Label>
                <p className="text-xs text-muted-foreground">{t('Allow this user to log in')}</p>
              </div>
              <Switch checked={formActive} onCheckedChange={setFormActive} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                {t('Cancel')}
              </Button>
              <Button onClick={handleSaveUser} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {editingUser ? t('Update') : t('Create')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Permissions Dialog ── */}
      <Dialog open={permDialogOpen} onOpenChange={setPermDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              {t('Menu Permissions')}
              {permRole && (
                <Badge variant="outline" className="ml-1 text-[10px] font-bold uppercase tracking-wider">
                  {permRole}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {t('Select which menus and submenus this role can access.')}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-4 -mr-4" style={{ maxHeight: 'calc(85vh - 180px)' }}>
            {permLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3 pb-4">
                {allMenuItems.map((group) => {
                  const isExpanded = expandedGroups.has(group.group);
                  return (
                    <div key={group.group} className="rounded-xl border border-slate-100 overflow-hidden">
                      {/* Group Header */}
                      <button
                        type="button"
                        className="flex items-center justify-between w-full px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition-colors text-left"
                        onClick={() => toggleGroupExpand(group.group)}
                      >
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                          {group.group}
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="p-3 space-y-2">
                          {group.items.map((item) => {
                            const hasSubs = item.subItems && item.subItems.length > 0;

                            if (!hasSubs) {
                              // Simple menu item (no subs)
                              const checked = isPermEnabled(item.label, null);
                              return (
                                <div
                                  key={item.label}
                                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                                  onClick={() => toggleTopLevel(item.label)}
                                >
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={() => toggleTopLevel(item.label)}
                                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                  />
                                  <span className="text-sm font-medium text-slate-700">{item.label}</span>
                                </div>
                              );
                            }

                            // Menu with sub-items
                            const allSubsChecked = item.subItems!.every((s) =>
                              permEntries.some(
                                (p) => p.menu_key === item.label && p.sub_menu_href === s.href && p.can_access
                              )
                            );
                            const someSubsChecked = item.subItems!.some((s) =>
                              permEntries.some(
                                (p) => p.menu_key === item.label && p.sub_menu_href === s.href && p.can_access
                              )
                            );

                            return (
                              <div key={item.label} className="rounded-lg border border-slate-50">
                                {/* Parent menu toggle */}
                                <div
                                  className="flex items-center gap-3 px-3 py-2 bg-white hover:bg-slate-50/50 transition-colors cursor-pointer rounded-t-lg"
                                  onClick={() => toggleAllSubs(item.label, item.subItems!)}
                                >
                                  <Checkbox
                                    checked={allSubsChecked}
                                    // @ts-ignore indeterminate support
                                    data-indeterminate={someSubsChecked && !allSubsChecked ? true : undefined}
                                    onCheckedChange={() => toggleAllSubs(item.label, item.subItems!)}
                                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                  />
                                  <span className="text-sm font-semibold text-slate-800">{item.label}</span>
                                  <span className="text-[10px] text-muted-foreground ml-auto">
                                    {item.subItems!.filter((s) =>
                                      permEntries.some(
                                        (p) => p.menu_key === item.label && p.sub_menu_href === s.href && p.can_access
                                      )
                                    ).length}
                                    /{item.subItems!.length}
                                  </span>
                                </div>

                                {/* Sub-items */}
                                <div className="pl-8 pr-3 pb-2 space-y-0.5">
                                  {item.subItems!.map((sub) => {
                                    const subChecked = permEntries.some(
                                      (p) =>
                                        p.menu_key === item.label &&
                                        p.sub_menu_href === sub.href &&
                                        p.can_access
                                    );
                                    return (
                                      <div
                                        key={sub.href}
                                        className="flex items-center gap-3 px-3 py-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                                        onClick={() => togglePerm(item.label, sub.href)}
                                      >
                                        <Checkbox
                                          checked={subChecked}
                                          onCheckedChange={() => togglePerm(item.label, sub.href)}
                                          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                        />
                                        <span className="text-[13px] text-slate-600">{sub.label}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" onClick={() => setPermDialogOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button onClick={handleSavePermissions} disabled={permSaving}>
              {permSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              {t('Save Permissions')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation ── */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Remove User')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('Are you sure you want to remove')} <strong>{deletingUser?.email}</strong>?{' '}
              {t('This will revoke their role and permissions. The auth account remains in Supabase.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('Remove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
