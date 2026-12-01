import React, { useState, useEffect } from 'react';
import { Layers, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Modal, Button, Field, Input, Select, Textarea, Alert } from '../ui';

const FORM_ID = 'storage-node-form';

const TYPE_LABELS = {
  room: 'Room',
  freezer: 'Freezer',
  shelf: 'Shelf',
  rack: 'Rack',
  box: 'Box',
};

export default function StorageNodeModal({ isOpen, onClose, onNodeSaved, parentNodes = [] }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('box');
  const [parentId, setParentId] = useState('');
  const [temperature, setTemperature] = useState('-80°C');
  const [notes, setNotes] = useState('');
  const [gridRows, setGridRows] = useState(9);
  const [gridCols, setGridCols] = useState(9);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setType('box');
      setParentId(parentNodes.length > 0 ? parentNodes[0]._id : '');
      setTemperature('-80°C');
      setNotes('');
      setGridRows(9);
      setGridCols(9);
      setError('');
    }
  }, [isOpen, parentNodes]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Enter a name for this storage element.');
      return;
    }

    setLoading(true);
    try {
      await api.createStorageNode({
        name,
        type,
        parentId: type === 'room' ? null : parentId,
        temperature,
        notes,
        gridRows: Number(gridRows),
        gridCols: Number(gridCols)
      });
      onNodeSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create the storage element. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="md"
      icon={Layers}
      title="Add storage"
      description="Build the room, freezer, shelf, rack and box hierarchy."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={FORM_ID} loading={loading}>
            Create
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <Alert tone="danger" icon={AlertCircle}>{error}</Alert>
        )}

        <Field label="Type" required>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="room">Room (top level)</option>
            <option value="freezer">Freezer (-80°C / -20°C)</option>
            <option value="shelf">Shelf</option>
            <option value="rack">Rack</option>
            <option value="box">Box (grid container)</option>
          </Select>
        </Field>

        <Field label="Name" required>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. CryoBox Red #4 (9x9) or Freezer -80°C #3"
            required
          />
        </Field>

        {type !== 'room' && (
          <Field label="Parent" required>
            <Select value={parentId} onChange={(e) => setParentId(e.target.value)} required>
              <option value="">Select a parent…</option>
              {parentNodes.map(p => (
                <option key={p._id} value={p._id}>
                  {TYPE_LABELS[p.type] || p.type}: {p.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="Temperature">
          <Select value={temperature} onChange={(e) => setTemperature(e.target.value)}>
            <option value="-80°C">Ultra-low (-80°C)</option>
            <option value="-20°C">Freezer (-20°C)</option>
            <option value="4°C">Refrigerated (4°C)</option>
            <option value="20°C">Room temperature (20°C)</option>
            <option value="-196°C">Liquid nitrogen (-196°C)</option>
          </Select>
        </Field>

        {type === 'box' && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rows" hint="Letters A, B, C…">
                <Input
                  type="number"
                  min={1}
                  max={16}
                  value={gridRows}
                  onChange={(e) => setGridRows(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </Field>
              <Field label="Columns" hint="Numbers 1, 2, 3…">
                <Input
                  type="number"
                  min={1}
                  max={16}
                  value={gridCols}
                  onChange={(e) => setGridCols(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </Field>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Capacity: <span className="font-medium text-slate-900 tabular-nums">{Number(gridRows) * Number(gridCols)} slots</span>
            </p>
          </div>
        )}

        <Field label="Notes" optional>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Manufacturer, model, serial number, intended samples…"
          />
        </Field>
      </form>
    </Modal>
  );
}
