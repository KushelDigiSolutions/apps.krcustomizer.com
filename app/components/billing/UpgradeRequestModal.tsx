"use client";
import { Box, Modal, Select, Textarea } from '@bigcommerce/big-design';
import { useState } from 'react';
import { useShop } from '../../contexts/ShopContext';
import { authenticatedFetch } from '@/lib/clientAuth';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function UpgradeRequestModal({ isOpen, onClose, onSuccess }: Props) {
  const { shop } = useShop();
  const [addonType, setAddonType] = useState('add_3d');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!shop) return;
    setSaving(true);
    try {
      const res = await authenticatedFetch('/api/billing/upgrade-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop, addon_type: addonType, notes }),
      });
      const data = await res.json();
      if (data?.status) {
        setNotes('');
        onSuccess();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      header="Request Plan Upgrade / Add-on"
      actions={[
        { text: 'Cancel', variant: 'subtle', onClick: onClose },
        { text: saving ? 'Submitting...' : 'Submit Request', onClick: handleSubmit, isLoading: saving },
      ]}
    >
      <Box marginBottom="medium">
        <Select
          label="Select Add-on or Upgrade"
          value={addonType}
          onOptionChange={(val) => setAddonType(String(val))}
          options={[
            { value: 'add_3d', content: 'Add 3D Module' },
            { value: 'upgrade_2d_to_ai', content: 'Upgrade 2D → 2D + AI Editor' },
            { value: 'increase_products', content: 'Increase Max Products Limit' },
            { value: 'increase_accessories', content: 'Increase Max Accessories Limit' },
            { value: 'increase_variants', content: 'Increase Max Variants Limit' },
            { value: 'topup_ai_credits', content: 'Top-up Monthly AI Credits' },
            { value: 'custom_dev', content: 'Custom Development / Change Request' },
          ]}
        />
      </Box>
      <Textarea
        label="Additional Details / Notes"
        placeholder="e.g., Need 50 more products or 3D configurator for apparel"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
    </Modal>
  );
}
