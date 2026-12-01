import React, { useState } from 'react';
import { Printer, QrCode, TestTube, Archive } from 'lucide-react';
import { Modal, Button, SegmentedControl } from '../ui';
import { getExpiryInfo, formatDate } from '../../lib/statusStyles';

// Labels are printed, so they are always black on white regardless of theme.
// Inside the sheet only black-based classes (text-black/…, border-black/…) are used,
// because the palette classes (slate, bg-white) invert in dark mode.

const FORMATS = [
  { value: 'tube', label: 'Cryo tube', icon: TestTube },
  { value: 'box', label: 'Box / rack', icon: Archive },
];

const FORMAT_HINT = {
  tube: 'Small labels for 1.5 ml / 2.0 ml cryovials: QR, ID, type and slot.',
  box: 'Large labels for box lids and rack headers: QR, ID, name, location and expiry.',
};

function QrImage({ sample, className }) {
  return (
    <div className={`flex-shrink-0 ${className}`}>
      {sample.qrCodeData ? (
        <img src={sample.qrCodeData} alt={`QR code for ${sample.sampleId}`} className="w-full h-full object-contain" />
      ) : (
        <QrCode className="w-full h-full text-black/30" aria-hidden="true" />
      )}
    </div>
  );
}

/** Cryo tube: compact strip, small QR, ID, type and slot. */
function TubeLabel({ sample }) {
  return (
    <div className="flex items-center gap-2 p-1.5 rounded border border-dashed border-black/40 break-inside-avoid min-w-0">
      <QrImage sample={sample} className="w-12 h-12" />
      <div className="min-w-0 leading-tight">
        <p className="font-mono text-[10px] font-semibold tracking-tight truncate">{sample.sampleId}</p>
        <p className="text-[9px] text-black/70 truncate">{sample.type}</p>
        {sample.storageLocation?.position && (
          <p className="font-mono text-[9px] text-black/70">{sample.storageLocation.position}</p>
        )}
      </div>
    </div>
  );
}

/** Box / rack: large label with a bigger QR, name, location, quantity and expiry. */
function BoxLabel({ sample }) {
  const expiry = getExpiryInfo(sample.expiryDate);
  return (
    <div className="flex items-start gap-4 p-4 rounded-md border-2 border-black break-inside-avoid min-w-0">
      <QrImage sample={sample} className="w-28 h-28" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="font-mono text-base font-semibold tracking-tight break-all">{sample.sampleId}</p>
          <span className="flex-shrink-0 px-1.5 py-0.5 rounded border border-black/60 text-[10px] font-medium">
            {sample.type}
          </span>
        </div>
        <p className="text-sm font-semibold leading-snug">{sample.name}</p>

        <dl className="text-[11px] leading-snug space-y-0.5">
          <div className="flex gap-1.5">
            <dt className="text-black/60 flex-shrink-0">Location</dt>
            <dd className="min-w-0 break-words">{sample.storagePath || 'Unassigned'}</dd>
          </div>
          {sample.storageLocation?.position && (
            <div className="flex gap-1.5">
              <dt className="text-black/60">Slot</dt>
              <dd className="font-mono font-semibold">{sample.storageLocation.position}</dd>
            </div>
          )}
          <div className="flex gap-1.5">
            <dt className="text-black/60">Qty</dt>
            <dd>{sample.quantity} {sample.unit} · {sample.temperatureReq || '-80°C'}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-black/60">Expiry</dt>
            <dd className={expiry?.isExpired ? 'font-semibold' : ''}>
              {expiry ? `${expiry.formattedDate}${expiry.isExpired ? ' (expired)' : ''}` : 'None'}
            </dd>
          </div>
        </dl>

        <p className="pt-1 text-[9px] text-black/50">
          Registered {formatDate(sample.createdAt)} · LabLedger
        </p>
      </div>
    </div>
  );
}

export default function PrintLabelSheetModal({ isOpen, onClose, samples = [] }) {
  const [labelFormat, setLabelFormat] = useState('tube'); // 'tube' (1.5ml / 2.0ml cryovial) or 'box' (cryobox top)

  const hasSamples = Boolean(samples && samples.length > 0);

  const handlePrint = () => {
    window.print();
  };

  const count = hasSamples ? samples.length : 0;
  const isTube = labelFormat === 'tube';

  return (
    <Modal
      open={isOpen && hasSamples}
      onClose={onClose}
      size="xl"
      icon={Printer}
      title="Print labels"
      description={`${count} sample${count === 1 ? '' : 's'} selected`}
      bodyClassName="p-0"
      footer={
        <>
          <span className="no-print mr-auto text-xs text-slate-500">
            Works with Avery 5160, cryo labels and thermal printers.
          </span>
          <Button className="no-print" onClick={onClose}>Close</Button>
          <Button className="no-print" variant="primary" icon={Printer} onClick={handlePrint}>
            Print {count} label{count === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      {hasSamples && (
        <>
          {/* Format options */}
          <div className="no-print px-5 sm:px-6 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <SegmentedControl
              ariaLabel="Label format"
              options={FORMATS}
              value={labelFormat}
              onChange={setLabelFormat}
            />
            <p className="text-xs text-slate-500">{FORMAT_HINT[labelFormat]}</p>
          </div>

          {/* Printable sheet preview */}
          <div className="px-5 sm:px-6 py-5 bg-slate-100">
            <div
              id="printable-label-sheet"
              className="rounded-lg border border-slate-200 p-4 sm:p-6"
              style={{ background: '#fff', color: '#000' }}
            >
              <div
                className={
                  isTube
                    ? 'grid grid-cols-2 sm:grid-cols-3 gap-2'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                }
              >
                {samples.map((sample) =>
                  isTube
                    ? <TubeLabel key={sample._id} sample={sample} />
                    : <BoxLabel key={sample._id} sample={sample} />
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
