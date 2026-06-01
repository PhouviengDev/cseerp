'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Save } from 'lucide-react';
import { useAppSettings } from '@/contexts/AppSettingsContext';

export function SidebarSettingsForm() {
  const { settings, updateSettings } = useAppSettings();
  const { toast } = useToast();

  const [saving, setSaving] = useState(false);
  const [intelShow, setIntelShow] = useState(settings.show_intelligence);
  const [intelLabel, setIntelLabel] = useState(settings.label_intelligence);

  const [invShow, setInvShow] = useState(settings.show_inventory);
  const [invLabel, setInvLabel] = useState(settings.label_inventory);

  const [opShow, setOpShow] = useState(settings.show_operational_flow);
  const [opLabel, setOpLabel] = useState(settings.label_operational_flow);

  const [govShow, setGovShow] = useState(settings.show_system_governance);
  const [govLabel, setGovLabel] = useState(settings.label_system_governance);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSettings({
        show_intelligence: intelShow,
        label_intelligence: intelLabel || 'Intelligence',
        show_inventory: invShow,
        label_inventory: invLabel || 'Inventory',
        show_operational_flow: opShow,
        label_operational_flow: opLabel || 'Operational Flow',
        show_system_governance: govShow,
        label_system_governance: govLabel || 'System Governance',
      });
      toast({
        title: 'Settings Saved',
        description: 'Sidebar headers and visibility settings updated.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update sidebar settings.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const sections = [
    {
      key: 'intel',
      defaultLabel: 'Intelligence',
      label: intelLabel,
      setLabel: setIntelLabel,
      show: intelShow,
      setShow: setIntelShow,
      description: 'Contains Dashboards (Assets, Inventory, Spares)'
    },
    {
      key: 'inv',
      defaultLabel: 'Inventory',
      label: invLabel,
      setLabel: setInvLabel,
      show: invShow,
      setShow: setInvShow,
      description: 'Contains Assets, Licenses, Disposal, Labeling, Inventory, Spare Parts'
    },
    {
      key: 'op',
      defaultLabel: 'Operational Flow',
      label: opLabel,
      setLabel: setOpLabel,
      show: opShow,
      setShow: setOpShow,
      description: 'Contains Receive/Returns, Issue/Checkout, Movement Log, Purchase Requests, Purchase Orders, Site Transfer'
    },
    {
      key: 'gov',
      defaultLabel: 'System Governance',
      label: govLabel,
      setLabel: setGovLabel,
      show: govShow,
      setShow: setGovShow,
      description: 'Contains Data Management (Types, Categories, Locations, etc.), Reports Hub, Inspections'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {sections.map((section) => (
          <div key={section.key} className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
            <div className="space-y-1.5 flex-1 max-w-sm">
              <h3 className="font-semibold text-sm text-slate-900">{section.defaultLabel} Group</h3>
              <p className="text-xs text-muted-foreground">{section.description}</p>
            </div>
            
            <div className="flex flex-1 items-center gap-4">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={`label-${section.key}`} className="text-xs font-bold uppercase text-slate-400">Header Display Title</Label>
                <Input
                  id={`label-${section.key}`}
                  value={section.label}
                  onChange={(e) => section.setLabel(e.target.value)}
                  placeholder={section.defaultLabel}
                  disabled={!section.show}
                  className="h-10 bg-white"
                />
              </div>
              
              <div className="flex flex-col items-center justify-center space-y-1.5 pt-6">
                <Label htmlFor={`show-${section.key}`} className="text-xs font-bold uppercase text-slate-400">Visible</Label>
                <div className="h-10 flex items-center justify-center">
                  <Switch
                    id={`show-${section.key}`}
                    checked={section.show}
                    onCheckedChange={section.setShow}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-start">
        <Button onClick={handleSave} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
