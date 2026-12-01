import React, { useState, useEffect } from 'react';
import { Save, AlertCircle, Building2, Hash, Tags } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Page,
  PageHeader,
  Card,
  Field,
  Input,
  Textarea,
  Button,
  Alert,
  Badge,
  LoadingState,
  SegmentedControl,
  useToast,
} from '../ui';

const SECTIONS = [
  { id: 'general', label: 'General', icon: Building2, title: 'General', description: 'How your lab appears across LabLedger.' },
  { id: 'ids', label: 'Sample IDs', icon: Hash, title: 'Sample IDs', description: 'Every new sample gets the next number in this sequence.' },
  { id: 'types', label: 'Sample types', icon: Tags, title: 'Sample types', description: 'These appear in the sample form and in filters.' },
];

export default function LabSettings() {
  const { user, permissions } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [idPrefix, setIdPrefix] = useState('LAB-');
  const [labName, setLabName] = useState('BioLedger Genomics & Specimen Institute');
  const [piName, setPiName] = useState('Dr. Sarah Chen');
  const [sampleTypesInput, setSampleTypesInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [section, setSection] = useState('general');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await api.getSettings();
      setSettings(data);
      setIdPrefix(data.idPrefix || 'LAB-');
      setLabName(data.labName || 'BioLedger Genomics & Specimen Institute');
      setPiName(data.piName || 'Dr. Sarah Chen');
      setSampleTypesInput((data.sampleTypes || []).join(', '));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Each section has its own Save button; all of them save the whole settings object.
  const handleSave = async (e) => {
    e.preventDefault();
    if (!permissions.canManageStorage) {
      toast.error('You can’t change lab settings', 'Only the lab admin can change the ID format and lab details.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const types = sampleTypesInput.split(',').map(t => t.trim()).filter(Boolean);
      await api.updateSettings({
        idPrefix: idPrefix.trim().toUpperCase(),
        sampleTypes: types,
        labName,
        piName
      });
      toast.success('Settings saved', 'New samples will use the updated ID format and types.');
    } catch (err) {
      setError(err.message || 'Could not save settings. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const year = new Date().getFullYear();
  const previewPrefix = idPrefix.trim().toUpperCase();
  const parsedTypes = sampleTypesInput.split(',').map(t => t.trim()).filter(Boolean);
  const current = SECTIONS.find((s) => s.id === section) || SECTIONS[0];

  return (
    <Page>
      <PageHeader
        title="Lab settings"
        description="Lab details, sample ID format and sample types."
        actions={<Badge tone="neutral">Admin only</Badge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-6 lg:gap-8">
        {/* Sub-navigation: a side list on large screens, a segmented row below lg */}
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="space-y-0.5">
            {SECTIONS.map((s) => {
              const active = s.id === section;
              const Icon = s.icon;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSection(s.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 h-9 px-3 rounded-lg text-left text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-brand-600' : 'text-slate-400'}`} aria-hidden="true" />
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="lg:hidden -mx-4 px-4 overflow-x-auto">
          <SegmentedControl
            ariaLabel="Settings sections"
            options={SECTIONS.map((s) => ({ value: s.id, label: s.label, icon: s.icon }))}
            value={section}
            onChange={setSection}
          />
        </div>

        <div className="min-w-0 max-w-2xl space-y-4">
          {error && (
            <Alert tone="danger" icon={AlertCircle} title="Settings not saved">
              {error}
            </Alert>
          )}

          {loading ? (
            <Card>
              <LoadingState label="Loading settings…" />
            </Card>
          ) : (
            <Card as="form" padding="none" onSubmit={handleSave} aria-labelledby="lab-settings-section-title">
              <div className="px-5 sm:px-6 pt-6 pb-6 space-y-6">
                <div>
                  <h2 id="lab-settings-section-title" className="text-base font-semibold tracking-tight text-slate-900">
                    {current.title}
                  </h2>
                  <p className="text-[13px] text-slate-500 mt-0.5">{current.description}</p>
                </div>

                {section === 'general' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Lab name">
                      <Input
                        type="text"
                        value={labName}
                        onChange={(e) => setLabName(e.target.value)}
                      />
                    </Field>
                    <Field label="Principal investigator">
                      <Input
                        type="text"
                        value={piName}
                        onChange={(e) => setPiName(e.target.value)}
                      />
                    </Field>
                  </div>
                )}

                {section === 'ids' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Prefix" hint="Letters are saved in upper case.">
                      <Input
                        type="text"
                        value={idPrefix}
                        onChange={(e) => setIdPrefix(e.target.value)}
                        placeholder="LAB-"
                        className="font-mono uppercase"
                      />
                    </Field>
                    <div>
                      <p className="block text-[13px] font-medium text-slate-700 mb-1.5">Preview</p>
                      <div
                        className="h-9 px-3 flex items-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-[13px] text-slate-900 truncate"
                        aria-live="polite"
                      >
                        {previewPrefix}{year}-0042
                      </div>
                    </div>
                  </div>
                )}

                {section === 'types' && (
                  <div className="space-y-3">
                    <Field label="Types" hint="Separate each type with a comma.">
                      <Textarea
                        rows={4}
                        value={sampleTypesInput}
                        onChange={(e) => setSampleTypesInput(e.target.value)}
                      />
                    </Field>
                    {parsedTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {parsedTypes.map((t, i) => (
                          <Badge key={`${t}-${i}`} tone="neutral">{t}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 rounded-b-xl flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">Saves all lab settings.</p>
                <Button type="submit" variant="primary" icon={Save} loading={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </Page>
  );
}
