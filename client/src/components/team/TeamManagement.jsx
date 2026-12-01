import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  MoreHorizontal,
  Users,
  Shield,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Mail,
  X,
  Send,
  UserPlus,
  RefreshCw,
  Copy,
  Check,
  Minus,
  Eye,
  EyeOff,
  KeyRound,
  Wand2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Page,
  PageHeader,
  Card,
  CardHeader,
  Drawer,
  Button,
  IconButton,
  Field,
  Input,
  Select,
  Alert,
  RoleBadge,
  Avatar,
  EmptyState,
  LoadingState,
  SegmentedControl,
  SearchInput,
  Tabs,
  useToast,
} from '../ui';
import { formatDate } from '../../lib/statusStyles';

// Who each role is for (column headers of the permissions table)
const ROLES = [
  { role: 'Admin', who: 'Lab owner / PI' },
  { role: 'Researcher', who: 'Scientist running studies' },
  { role: 'Technician', who: 'Day-to-day lab staff' },
  { role: 'Viewer', who: 'Supervisor or auditor' },
];

// What each role can do (mirrors the permission flags in AuthContext)
const CAPABILITIES = [
  { label: 'View samples, storage, transfers and audit history', roles: ['Admin', 'Researcher', 'Technician', 'Viewer'] },
  { label: 'Export reports', roles: ['Admin', 'Researcher', 'Technician', 'Viewer'] },
  { label: 'Register and edit samples', roles: ['Admin', 'Researcher', 'Technician'] },
  { label: 'Create transfers and print labels', roles: ['Admin', 'Researcher', 'Technician'] },
  { label: 'Write experiment notes', roles: ['Admin', 'Researcher'] },
  { label: 'Delete samples', roles: ['Admin'] },
  { label: 'Approve transfers', roles: ['Admin'] },
  { label: 'Manage storage, sample types and ID format', roles: ['Admin'] },
  { label: 'Manage team and roles', roles: ['Admin'] },
];

const PASSWORD_MODES = [
  { value: 'auto', label: 'Generate', icon: Wand2 },
  { value: 'custom', label: 'Custom', icon: KeyRound },
];

// Choices in the per-row role menu (same values and labels as the old dropdown)
const ROLE_OPTIONS = [
  { value: 'Admin', label: 'Admin (PI / Owner)' },
  { value: 'Researcher', label: 'Researcher' },
  { value: 'Technician', label: 'Technician' },
  { value: 'Viewer', label: 'Viewer / Auditor' },
];

const PAGE_TABS = [
  { id: 'members', label: 'Members', icon: Users },
  { id: 'roles', label: 'Roles and permissions', icon: Shield },
];

const MENU_WIDTH = 224;

/**
 * Small popover listing the four roles, anchored to a row's ⋯ button.
 * Rendered in a portal so the table's scroll container can't clip it.
 * Escape, Tab, a click outside, scrolling or resizing close it.
 */
function RoleMenu({ anchorEl, memberName, currentRole, onSelect, onClose }) {
  const menuRef = useRef(null);
  const itemRefs = useRef([]);
  const [pos, setPos] = useState(null);

  // Position below the trigger, right-aligned; flip above when there's no room
  useLayoutEffect(() => {
    if (!anchorEl || !menuRef.current) return;
    const r = anchorEl.getBoundingClientRect();
    const h = menuRef.current.offsetHeight;
    const left = Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    const below = r.bottom + 4;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 4) : below;
    setPos({ top, left });
  }, [anchorEl]);

  // Focus the current role once positioned
  useEffect(() => {
    if (!pos) return;
    const i = Math.max(0, ROLE_OPTIONS.findIndex((o) => o.value === currentRole));
    itemRefs.current[i]?.focus({ preventScroll: true });
  }, [pos, currentRole]);

  useEffect(() => {
    const close = () => onClose(false);
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || anchorEl?.contains(e.target)) return;
      onClose(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [anchorEl, onClose]);

  const onKeyDown = (e) => {
    const items = itemRefs.current.filter(Boolean);
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
    } else if (e.key === 'Tab') {
      onClose(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Change role for ${memberName}`}
      onKeyDown={onKeyDown}
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: MENU_WIDTH, visibility: pos ? 'visible' : 'hidden' }}
      className="fixed z-[1200] rounded-xl border border-slate-200 bg-white p-1 shadow-lg animate-fade-in"
    >
      <p className="px-2.5 pt-1.5 pb-1 text-xs text-slate-500">Change role</p>
      {ROLE_OPTIONS.map((o, i) => {
        const checked = o.value === currentRole;
        return (
          <button
            key={o.value}
            ref={(el) => (itemRefs.current[i] = el)}
            type="button"
            role="menuitemradio"
            aria-checked={checked}
            tabIndex={-1}
            onClick={() => onSelect(o.value)}
            className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors focus:outline-none focus-visible:bg-slate-100 hover:bg-slate-50 ${
              checked ? 'font-medium text-slate-900' : 'text-slate-700'
            }`}
          >
            {o.label}
            {checked && <Check className="w-4 h-4 text-brand-600 flex-shrink-0" aria-hidden="true" />}
          </button>
        );
      })}
    </div>,
    document.body
  );
}

export default function TeamManagement() {
  const { user: currentUser, permissions } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [mailFeedback, setMailFeedback] = useState(null);

  // Layout state
  const [activeTab, setActiveTab] = useState('members');
  const [query, setQuery] = useState('');
  const [roleMenu, setRoleMenu] = useState(null); // { user, anchorEl }
  const roleMenuRef = useRef(null);
  roleMenuRef.current = roleMenu;

  const closeRoleMenu = React.useCallback((returnFocus) => {
    const anchor = roleMenuRef.current?.anchorEl;
    setRoleMenu(null);
    if (returnFocus && anchor) anchor.focus({ preventScroll: true });
  }, []);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email, u.department, u.role].some((v) => (v || '').toLowerCase().includes(q))
    );
  }, [users, query]);

  // Register Modal state (Admin only)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Technician');
  const [department, setDepartment] = useState('Specimen Biobank');
  const [password, setPassword] = useState('');
  const [passwordMode, setPasswordMode] = useState('auto'); // 'auto' or 'custom'
  const [showPassword, setShowPassword] = useState(true);
  const [copied, setCopied] = useState(false);
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  // Random Password Generator
  const generateRandomPassword = () => {
    const prefixes = ['Lab', 'Bio', 'Specimen', 'Cryo', 'Gene', 'Helix', 'Vault', 'Pulse'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const num = Math.floor(1000 + Math.random() * 9000);
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let salt = '';
    for (let i = 0; i < 3; i++) {
      salt += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const specialChars = ['!', '@', '#', '$', '%', '&'];
    const special = specialChars[Math.floor(Math.random() * specialChars.length)];
    const generated = `${prefix}@${num}${salt}${special}`;
    setPassword(generated);
    setCopied(false);
    return generated;
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      toast.success('Password copied', 'Paste it somewhere safe or share it with the new member.');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Could not copy the password', 'Select the password and copy it manually.');
    }
  };

  const handlePasswordModeChange = (mode) => {
    if (mode === passwordMode) return;
    if (mode === 'auto') {
      setPasswordMode('auto');
      if (!password) generateRandomPassword();
    } else {
      setPasswordMode('custom');
      setPassword('');
    }
  };

  const handleOpenAddModal = () => {
    setAddError('');
    setMailFeedback(null);
    setPasswordMode('auto');
    setShowPassword(true);
    setCopied(false);
    generateRandomPassword();
    setIsAddModalOpen(true);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await api.getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    if (!permissions.canManageTeam) {
      toast.error('You can’t change roles', 'Only the lab admin can change what team members can do.');
      return;
    }

    try {
      await api.updateUserRole(userId, newRole);
      toast.success('Role updated', `Role changed to ${newRole}.`);
      fetchUsers();
    } catch (err) {
      toast.error('Could not update the role', err.message);
    }
  };

  const handleRegisterNewMember = async (e) => {
    e.preventDefault();
    setAddError('');
    setMailFeedback(null);

    if (!name.trim()) {
      setAddError('Enter the member’s full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setAddError('Enter a valid email address.');
      return;
    }

    let finalPassword = password.trim();
    if (passwordMode === 'custom') {
      if (!finalPassword || finalPassword.length < 6) {
        setAddError('Enter a custom password of at least 6 characters.');
        return;
      }
    } else {
      if (!finalPassword) {
        finalPassword = generateRandomPassword();
      }
    }

    setAddLoading(true);
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        role,
        department: department.trim(),
        password: finalPassword
      });

      setMessage(`${name.trim()} was enrolled as ${role}.`);
      setMailFeedback(res.mailStatus);

      // Reset form
      setName('');
      setEmail('');
      setPassword('');
      setIsAddModalOpen(false);
      fetchUsers();
    } catch (err) {
      setAddError(err.message || 'Could not enroll this member. Try again.');
    } finally {
      setAddLoading(false);
    }
  };

  const mailFailed = mailFeedback && mailFeedback.success === false;
  const customTooShort = passwordMode === 'custom' && password && password.length < 6;

  return (
    <Page>
      <PageHeader
        title="Team"
        count={users.length}
        description="Everyone who can sign in to this lab, and what each role is allowed to do."
        actions={
          permissions.canManageTeam && (
            <Button variant="primary" icon={UserPlus} onClick={handleOpenAddModal}>
              Add member
            </Button>
          )
        }
      />

      {message && (
        <Alert
          tone={mailFailed ? 'warning' : 'success'}
          icon={mailFailed ? AlertTriangle : CheckCircle2}
          title={message}
          action={
            <button
              type="button"
              onClick={() => setMessage('')}
              className="-mr-1 -mt-0.5 p-1 rounded opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          {mailFailed
            ? 'The welcome email could not be sent. Share the sign-in details with them directly.'
            : 'A welcome email with the sign-in link and password was sent to them.'}
        </Alert>
      )}

      <Tabs tabs={PAGE_TABS} value={activeTab} onChange={setActiveTab} />

      {activeTab === 'members' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-100">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery('')}
              placeholder="Search by name, email, department or role"
              aria-label="Search members"
              className="w-full sm:max-w-sm"
            />
            {!permissions.canManageTeam && (
              <span className="text-xs text-slate-500">Read-only for your role ({currentUser?.role})</span>
            )}
          </div>

          {loading && users.length === 0 ? (
            <LoadingState label="Loading team…" />
          ) : users.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No team members yet"
              description={permissions.canManageTeam ? 'Add a member to give them access to the lab.' : undefined}
            />
          ) : filteredUsers.length === 0 ? (
            <EmptyState
              compact
              icon={Users}
              title="No members match your search"
              description="Try a different name, email or role."
              action={<Button size="sm" onClick={() => setQuery('')}>Clear search</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th scope="col" className="py-2.5 px-5 font-medium">Member</th>
                    <th scope="col" className="py-2.5 px-4 font-medium">Department</th>
                    <th scope="col" className="py-2.5 px-4 font-medium">Role</th>
                    <th scope="col" className="py-2.5 px-5 font-medium text-right">Joined</th>
                    {permissions.canManageTeam && (
                      <th scope="col" className="py-2.5 pl-2 pr-4 w-12">
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const menuOpen = roleMenu?.user?._id === u._id;
                    return (
                      <tr key={u._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={u.name} />
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">{u.name}</p>
                              <p className="text-xs text-slate-500 truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{u.department || '—'}</td>
                        <td className="py-3 px-4">
                          <RoleBadge role={u.role} />
                        </td>
                        <td className="py-3 px-5 text-slate-500 text-right whitespace-nowrap tabular-nums">
                          {formatDate(u.createdAt)}
                        </td>
                        {permissions.canManageTeam && (
                          <td className="py-3 pl-2 pr-4 text-right">
                            <IconButton
                              icon={MoreHorizontal}
                              label={`Change role for ${u.name}`}
                              aria-haspopup="menu"
                              aria-expanded={menuOpen}
                              className={menuOpen ? 'bg-slate-100 text-slate-900' : ''}
                              onClick={(e) => {
                                const anchorEl = e.currentTarget;
                                setRoleMenu(menuOpen ? null : { user: u, anchorEl });
                              }}
                            />
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <CardHeader
            title="Roles and permissions"
            description="Each role sees only the screens and actions that fit its job"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th scope="col" className="py-2.5 px-5 text-xs font-medium text-slate-500 min-w-[220px]">What they can do</th>
                  {ROLES.map((r) => (
                    <th key={r.role} scope="col" className="py-2.5 px-3 text-center align-bottom min-w-[110px]">
                      <RoleBadge role={r.role} size="sm" />
                      <span className="block mt-1 text-[11px] font-normal text-slate-500">{r.who}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CAPABILITIES.map((cap) => (
                  <tr key={cap.label}>
                    <th scope="row" className="py-2.5 px-5 font-normal text-slate-700">{cap.label}</th>
                    {ROLES.map((r) => {
                      const allowed = cap.roles.includes(r.role);
                      return (
                        <td key={r.role} className="py-2.5 px-3 text-center">
                          {allowed ? (
                            <Check className="inline-block w-4 h-4 text-emerald-600" role="img" aria-label="Allowed" />
                          ) : (
                            <Minus className="inline-block w-4 h-4 text-slate-300" role="img" aria-label="Not allowed" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Role menu for the open row (Admin only) */}
      {permissions.canManageTeam && roleMenu && (
        <RoleMenu
          anchorEl={roleMenu.anchorEl}
          memberName={roleMenu.user.name}
          currentRole={roleMenu.user.role}
          onClose={closeRoleMenu}
          onSelect={(newRole) => {
            const target = roleMenu.user;
            closeRoleMenu(true);
            if (newRole !== target.role) handleRoleChange(target._id, newRole);
          }}
        />
      )}

      {/* Enroll member side panel (Admin only) */}
      <Drawer
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        size="lg"
        icon={UserPlus}
        title="Enroll member"
        description="Add a technician, researcher or viewer. They get their sign-in details by email."
        footer={
          <>
            <span className="hidden sm:inline-flex items-center gap-1.5 mr-auto text-xs text-slate-500">
              <Shield className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              Passwords are stored encrypted
            </span>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="enroll-member-form" variant="primary" icon={Send} loading={addLoading}>
              Enroll and email
            </Button>
          </>
        }
      >
        <form id="enroll-member-form" onSubmit={handleRegisterNewMember} className="space-y-4">
          {addError && (
            <Alert tone="danger" icon={AlertCircle}>
              {addError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full name" required>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dr. Alex Morgan"
                autoComplete="off"
                required
                data-autofocus
              />
            </Field>

            <Field label="Email" required>
              <Input
                type="email"
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex.morgan@yopmail.com"
                autoComplete="off"
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Role" required>
              <Select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="Technician">Technician (lab staff)</option>
                <option value="Researcher">Researcher (scientist)</option>
                <option value="Viewer">Viewer (auditor)</option>
              </Select>
            </Field>

            <Field label="Department" optional>
              <Input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Specimen Biobank"
              />
            </Field>
          </div>

          {/* Initial password */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label htmlFor="enroll-member-password" className="text-[13px] font-medium text-slate-700">
                Initial password
                <span className="text-danger-600 ml-0.5" aria-hidden="true">*</span>
              </label>
              <SegmentedControl
                size="sm"
                ariaLabel="Password type"
                options={PASSWORD_MODES}
                value={passwordMode}
                onChange={handlePasswordModeChange}
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                {passwordMode === 'auto' ? (
                  <Input
                    id="enroll-member-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    readOnly
                    className="font-mono tracking-wide"
                    aria-describedby="enroll-member-password-hint"
                  />
                ) : (
                  <Input
                    id="enroll-member-password"
                    type={showPassword ? 'text' : 'password'}
                    icon={KeyRound}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="font-mono"
                    invalid={Boolean(customTooShort)}
                    aria-invalid={customTooShort ? true : undefined}
                    aria-describedby="enroll-member-password-hint"
                    autoComplete="new-password"
                    required
                  />
                )}
              </div>
              <IconButton
                variant="secondary"
                size="md"
                icon={showPassword ? EyeOff : Eye}
                label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
              />
              {passwordMode === 'auto' && (
                <>
                  <IconButton
                    variant="secondary"
                    size="md"
                    icon={copied ? Check : Copy}
                    label={copied ? 'Copied' : 'Copy password'}
                    onClick={handleCopyPassword}
                  />
                  <Button variant="secondary" icon={RefreshCw} onClick={generateRandomPassword} aria-label="New password">
                    <span className="hidden sm:inline">New password</span>
                  </Button>
                </>
              )}
            </div>

            <p
              id="enroll-member-password-hint"
              className={`mt-1.5 text-xs ${customTooShort ? 'text-danger-600' : 'text-slate-500'}`}
            >
              {passwordMode === 'auto'
                ? 'A random password is generated and sent to the member by email.'
                : customTooShort
                  ? 'Use at least 6 characters.'
                  : 'This password is sent to the member in their welcome email.'}
            </p>
          </div>

          <Alert tone="info" icon={Send}>
            A welcome email with the sign-in link and password will be sent to{' '}
            <span className="font-medium">{email || 'the new member'}</span>.
          </Alert>
        </form>
      </Drawer>
    </Page>
  );
}
