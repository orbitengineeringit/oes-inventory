import { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Printer, X } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { escHtml, safeUrl } from '@/lib/printSafe';
import orbitLogo from '@/assets/orbit-logo.png';

const preloadedLogo = new Image();
preloadedLogo.src = orbitLogo;

interface ChallanData {
  challan_number: string;
  transaction_date: string;
  material_name: string;
  quantity: number;
  unit?: string;
  serial_numbers?: string[];
  issued_to_name: string;
  issued_to_type: 'employee' | 'site';
  issued_by: string;
  from_location?: string;
  purpose?: string;
  po_number?: string;
  remarks?: string;
  vehicle_no?: string;
  transport_mode?: string;
  condition?: string;
  rate?: number;
  site_location?: string;
  site_contact?: string;
  expected_return_date?: string;
  material_type?: string;
  category_name?: string;
  hsn_code?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: ChallanData | null;
}

interface Signature {
  name: string;
  designation: string | null;
  role: string;
  image_url: string;
}

const ORBIT = { teal: '#0891b2', darkBlue: '#1a5276', lightTeal: '#e0f7fa', bgTeal: '#f0fdfa' };

const COMPANY = {
  name: 'Orbit Engineering Solutions',
  address: 'First Floor, Shalimar Enclave, 12/2, E-3, Arera Colony, Bhopal, Madhya Pradesh – 462016',
  phone: '7024128029',
  email: 'info@orbitengineerings.com',
  gstin: '23ANXPT9658H1ZY',
  logo: orbitLogo,
};

export const DeliveryChallan = ({ open, onClose, data }: Props) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [signatures, setSignatures] = useState<Signature[]>([]);

  useEffect(() => {
    if (open) {
      supabase.from('signatures').select('*').eq('is_active', true).then(async ({ data }) => {
        const sigs = (data as Signature[]) || [];
        // Convert public URLs to signed URLs since the signatures bucket is now private.
        const withSigned = await Promise.all(sigs.map(async (s) => {
          try {
            // Extract the storage object path from the existing URL
            const marker = '/signatures/';
            const idx = s.image_url.indexOf(marker);
            const path = idx >= 0 ? s.image_url.substring(idx + marker.length) : s.image_url;
            const { data: signed } = await supabase.storage
              .from('signatures')
              .createSignedUrl(decodeURIComponent(path), 300);
            return { ...s, image_url: signed?.signedUrl || s.image_url };
          } catch {
            return s;
          }
        }));
        setSignatures(withSigned);
      });
    }
  }, [open]);

  if (!data) return null;

  const getSig = (role: string) => signatures.find(s => s.role === role);
  const fmtDate = data.transaction_date ? format(new Date(data.transaction_date), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy');
  const fmtTime = format(new Date(), 'hh:mm a');

  const infoRows: [string, string][] = [
    ['Challan No.', data.challan_number],
    ['Date', fmtDate],
    ['Time', fmtTime],
    ['Issued By', data.issued_by || '-'],
    ...(data.po_number ? [['PO / Ref No.', data.po_number] as [string, string]] : []),
    ...(data.from_location ? [['From Location', data.from_location] as [string, string]] : []),
    ...(data.vehicle_no ? [['Vehicle No.', data.vehicle_no] as [string, string]] : []),
    ...(data.transport_mode ? [['Transport Mode', data.transport_mode] as [string, string]] : []),
    ...(data.expected_return_date ? [['Expected Return', format(new Date(data.expected_return_date), 'dd/MM/yyyy')] as [string, string]] : []),
  ];
  // Ensure even number of cells for 2-col grid
  if (infoRows.length % 2 !== 0) infoRows.push(['', '']);

  const sigBlock = (role: string, label: string, sub: string) => {
    const s = getSig(role);
    return (
      <div className="text-center flex-1">
        <div className="min-h-[60px] flex flex-col items-center justify-end">
          {s ? (
            <>
              <img src={s.image_url} alt={s.name} className="h-12 object-contain mb-1" />
              <div className="text-xs font-semibold">{s.name}</div>
              {s.designation && <div className="text-[9px] text-gray-500">{s.designation}</div>}
            </>
          ) : null}
        </div>
        <div className="border-t border-gray-400 mt-3 pt-1.5 text-xs font-bold">{label}</div>
        <div className="text-[9px] text-gray-500">{sub}</div>
      </div>
    );
  };

  const handlePrint = () => {
    const pw = window.open('', '_blank');
    if (!pw) { alert('Please allow popups for printing'); return; }

    const logoImg = document.getElementById('challan-logo') as HTMLImageElement;
    let logoSrc = '';
    if (logoImg?.complete) {
      const c = document.createElement('canvas');
      c.width = logoImg.naturalWidth; c.height = logoImg.naturalHeight;
      const ctx = c.getContext('2d');
      if (ctx) { ctx.drawImage(logoImg, 0, 0); logoSrc = c.toDataURL('image/png'); }
    }

    const sigHtml = (role: string, label: string, sub: string) => {
      const s = getSig(role);
      return `<div class="sig-box"><div class="sig-space">${s ? `<img src="${safeUrl(s.image_url)}" class="sig-img"/><div class="sig-name">${escHtml(s.name)}</div>${s.designation ? `<div class="sig-desg">${escHtml(s.designation)}</div>` : ''}` : ''}</div><div class="sig-line">${escHtml(label)}</div><div class="sig-sub">${escHtml(sub)}</div></div>`;
    };

    const infoHtml = infoRows.map(([l, v], i) => l ? `<div class="info-cell${i % 2 === 0 ? ' odd' : ''}""><span class="info-lbl">${escHtml(l)}</span><span class="info-val">${escHtml(v)}</span></div>` : `<div class="info-cell"></div>`).join('');

    pw.document.write(`<!DOCTYPE html><html><head><title>Delivery Challan - ${escHtml(data.challan_number)}</title>
<style>
@page{size:A4;margin:12mm 10mm}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,sans-serif;background:#fff;color:#333;font-size:13px}
.page{width:190mm;min-height:267mm;margin:0 auto;border:2px solid ${ORBIT.teal};display:flex;flex-direction:column;position:relative}
.header{display:flex;align-items:center;background:linear-gradient(135deg,${ORBIT.bgTeal},${ORBIT.lightTeal});padding:16px 20px;border-bottom:2px solid ${ORBIT.teal}}
.logo{width:80px;margin-right:16px}
.logo img{width:100%;height:auto}
.co-name{font-size:22px;font-weight:bold;color:${ORBIT.teal};margin-bottom:3px}
.co-det{font-size:10px;color:#555;line-height:1.5}
.co-det b{color:#333}
.title-bar{background:linear-gradient(135deg,${ORBIT.darkBlue},${ORBIT.teal});color:#fff;text-align:center;padding:10px;font-size:18px;font-weight:bold;letter-spacing:2px}
.info-grid{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #e0e0e0}
.info-cell{padding:8px 20px;border-bottom:1px solid #f0f0f0;display:flex;justify-content:space-between;font-size:12px}
.info-cell.odd{border-right:1px solid #f0f0f0}
.info-lbl{font-weight:600;color:#555}
.info-val{text-align:right;font-weight:500}
.section-hdr{background:${ORBIT.bgTeal};padding:7px 20px;font-weight:bold;font-size:12px;color:${ORBIT.teal};border-bottom:1px solid #e0e0e0;border-top:1px solid #e0e0e0;text-transform:uppercase;letter-spacing:0.5px}
.consignee{padding:10px 20px;background:#fafafa;border-bottom:1px solid #e0e0e0}
.consignee-name{font-size:15px;font-weight:bold;color:#333}
.consignee-sub{font-size:11px;color:#666;margin-top:3px}
table{width:100%;border-collapse:collapse}
th{background:${ORBIT.bgTeal};color:${ORBIT.teal};font-size:12px;padding:8px 14px;text-align:left;border-bottom:2px solid ${ORBIT.teal};font-weight:600}
td{padding:8px 14px;font-size:12px;border-bottom:1px solid #e0e0e0}
.mono{font-family:'Courier New',monospace;font-size:11px}
.remarks{padding:10px 20px;border-top:1px solid #e0e0e0}
.remarks-title{font-weight:bold;font-size:11px;color:#555;margin-bottom:4px}
.remarks-text{background:#fafafa;padding:8px 12px;border:1px solid #e8e8e8;border-radius:3px;font-size:11px;font-style:italic;min-height:30px}
.content-grow{flex:1}
.sig-section{display:flex;justify-content:space-between;padding:20px 20px 16px;gap:20px}
.sig-box{flex:1;text-align:center}
.sig-space{min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.sig-img{height:50px;object-fit:contain;margin-bottom:4px}
.sig-name{font-size:11px;font-weight:bold}
.sig-desg{font-size:9px;color:#666}
.sig-line{border-top:1px solid #555;margin-top:12px;padding-top:5px;font-size:11px;font-weight:bold}
.sig-sub{font-size:9px;color:#666}
.footer{text-align:center;padding:8px;background:#f8f8f8;border-top:1px solid #e0e0e0;font-size:9px;color:#888}
.terms{padding:8px 20px;border-top:1px solid #e0e0e0;font-size:9px;color:#777}
.terms-title{font-weight:bold;font-size:10px;color:#555;margin-bottom:3px}
@media print{body{padding:0}.page{border:2px solid ${ORBIT.teal};page-break-after:always}}
</style></head><body>
<div class="page">
  <div class="header">
    <div class="logo"><img src="${logoSrc || COMPANY.logo}" alt="Logo"/></div>
    <div>
      <div class="co-name">${COMPANY.name}</div>
      <div class="co-det">${COMPANY.address}<br/>Phone: ${COMPANY.phone} | Email: ${COMPANY.email}<br/><b>GSTIN: ${COMPANY.gstin}</b></div>
    </div>
  </div>
  <div class="title-bar">DELIVERY CHALLAN</div>
  <div class="info-grid">${infoHtml}</div>
  <div class="section-hdr">Consignee Details (${data.issued_to_type === 'site' ? 'Site' : 'Party'})</div>
  <div class="consignee">
    <div class="consignee-name">${escHtml(data.issued_to_name)}</div>
    ${data.site_location ? `<div class="consignee-sub">📍 Location: ${escHtml(data.site_location)}</div>` : ''}
    ${data.site_contact ? `<div class="consignee-sub">📞 Contact: ${escHtml(data.site_contact)}</div>` : ''}
    ${data.purpose ? `<div class="consignee-sub">Purpose: ${escHtml(data.purpose)}</div>` : ''}
  </div>
  <div class="section-hdr">Material Details</div>
  <table>
    <thead><tr><th style="width:40px">#</th><th>Description of Goods</th>${data.hsn_code ? '<th>HSN Code</th>' : ''}${data.category_name ? '<th>Category</th>' : ''}<th style="text-align:center;width:60px">Qty</th><th style="width:60px">Unit</th>${data.condition ? '<th>Condition</th>' : ''}${data.rate ? '<th style="text-align:right">Rate (₹)</th><th style="text-align:right">Amount (₹)</th>' : ''}<th>Serial / ID Numbers</th></tr></thead>
    <tbody>
      <tr>
        <td>1</td>
         <td style="font-weight:500">${escHtml(data.material_name)}${data.material_type ? `<div style="font-size:10px;color:#888;margin-top:2px">Type: ${escHtml(data.material_type)}</div>` : ''}</td>
         ${data.hsn_code ? `<td style="font-family:monospace;font-size:12px">${escHtml(data.hsn_code)}</td>` : ''}
         ${data.category_name ? `<td>${escHtml(data.category_name)}</td>` : ''}
        <td style="text-align:center;font-weight:bold;font-size:14px">${data.quantity}</td>
        <td>${escHtml(data.unit || 'pcs')}</td>
        ${data.condition ? `<td style="text-transform:capitalize">${escHtml(data.condition)}</td>` : ''}
        ${data.rate ? `<td style="text-align:right">${data.rate.toFixed(2)}</td><td style="text-align:right;font-weight:bold">${(data.rate * data.quantity).toFixed(2)}</td>` : ''}
        <td>${data.serial_numbers?.length ? `<span class="mono">${escHtml(data.serial_numbers.join(', '))}</span>` : '-'}</td>
      </tr>
      ${data.rate ? `<tr><td colspan="${3 + (data.hsn_code ? 1 : 0) + (data.category_name ? 1 : 0) + (data.condition ? 1 : 0) + 1}" style="text-align:right;font-weight:bold;border-bottom:none">Total Amount:</td><td style="text-align:right;font-weight:bold;font-size:14px;color:${ORBIT.teal};border-bottom:2px solid ${ORBIT.teal}">₹ ${(data.rate * data.quantity).toFixed(2)}</td><td style="border-bottom:none"></td></tr>` : ''}
    </tbody>
  </table>
  ${data.remarks ? `<div class="remarks"><div class="remarks-title">Remarks / Special Instructions:</div><div class="remarks-text">${escHtml(data.remarks)}</div></div>` : ''}
  <div class="terms"><div class="terms-title">Terms & Conditions:</div>1. Goods received in good condition unless noted above. 2. This challan is not a tax invoice. 3. All disputes subject to Bhopal jurisdiction.</div>
  <div class="content-grow"></div>
  <div class="sig-section">
    ${sigHtml('issued_by', 'Prepared / Issued By', '(Store In-Charge)')}
    ${sigHtml('received_by', 'Received By', '(Receiver\'s Name & Sign)')}
    ${sigHtml('authorized_by', 'Authorized By', '(Management)')}
  </div>
  <div class="footer">This is a computer-generated document. No signature required if digitally authorized. © ${new Date().getFullYear()} ${COMPANY.name}</div>
</div></body></html>`);

    pw.document.close();
    pw.focus();
    setTimeout(() => { pw.print(); pw.close(); }, 400);
  };

  // Preview (in-dialog) — scaled A4
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[860px] max-h-[92vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-2">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Printer className="h-4 w-4" style={{ color: ORBIT.teal }} />
            Delivery Challan Preview
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef} className="bg-white mx-4 mb-2">
          {/* A4 aspect ratio container */}
          <div className="overflow-hidden rounded" style={{ border: `2px solid ${ORBIT.teal}`, minHeight: '900px', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <div className="flex items-center p-4" style={{ background: `linear-gradient(135deg, ${ORBIT.bgTeal}, ${ORBIT.lightTeal})`, borderBottom: `2px solid ${ORBIT.teal}` }}>
              <div className="w-[72px] mr-4 flex-shrink-0">
                <img id="challan-logo" src={COMPANY.logo} alt="Logo" className="w-full h-auto" crossOrigin="anonymous" loading="eager" />
              </div>
              <div className="flex-1">
                <div className="text-xl font-bold" style={{ color: ORBIT.teal }}>{COMPANY.name}</div>
                <div className="text-[10px] text-gray-500 leading-relaxed mt-0.5">
                  {COMPANY.address}
                  <br />Phone: {COMPANY.phone} | Email: {COMPANY.email}
                  <div className="font-bold text-gray-800 mt-0.5">GSTIN: {COMPANY.gstin}</div>
                </div>
              </div>
            </div>

            {/* Title Bar */}
            <div className="text-white text-center py-2.5 text-base font-bold tracking-widest" style={{ background: `linear-gradient(135deg, ${ORBIT.darkBlue}, ${ORBIT.teal})` }}>
              DELIVERY CHALLAN
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 text-xs">
              {infoRows.map(([label, val], i) => (
                <div key={i} className={`flex justify-between px-5 py-2 border-b border-gray-200 ${i % 2 === 0 ? 'border-r' : ''}`}>
                  {label ? (
                    <>
                      <span className="font-semibold text-gray-500">{label}:</span>
                      <span className={label === 'Challan No.' ? 'font-mono font-bold' : 'font-medium'} style={label === 'Challan No.' ? { color: ORBIT.teal } : undefined}>{val}</span>
                    </>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Consignee */}
            <div className="px-5 py-1.5 text-xs font-bold border-b border-gray-200 uppercase tracking-wide" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              Consignee Details ({data.issued_to_type === 'site' ? 'Site' : 'Party'})
            </div>
            <div className="px-5 py-3 border-b border-gray-200 bg-gray-50/50">
              <div className="font-bold text-sm">{data.issued_to_name}</div>
              {data.site_location && <div className="text-[11px] text-gray-500 mt-1">📍 {data.site_location}</div>}
              {data.site_contact && <div className="text-[11px] text-gray-500">📞 {data.site_contact}</div>}
              {data.purpose && <div className="text-[11px] text-gray-600 mt-1">Purpose: {data.purpose}</div>}
            </div>

            {/* Material Table */}
            <div className="px-5 py-1.5 text-xs font-bold border-b border-gray-200 uppercase tracking-wide" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              Material Details
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: ORBIT.bgTeal }}>
                  <th className="px-3 py-2 text-left font-semibold w-10" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>#</th>
                  <th className="px-3 py-2 text-left font-semibold" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Description of Goods</th>
                  {data.hsn_code && <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>HSN Code</th>}
                  <th className="px-3 py-2 text-center font-semibold w-14" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Qty</th>
                  <th className="px-3 py-2 text-left font-semibold w-14" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Unit</th>
                  {data.condition && <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Condition</th>}
                  {data.rate && (
                    <>
                      <th className="px-3 py-2 text-right font-semibold w-20" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Rate (₹)</th>
                      <th className="px-3 py-2 text-right font-semibold w-24" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Amount (₹)</th>
                    </>
                  )}
                  <th className="px-3 py-2 text-left font-semibold" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 py-2 border-b border-gray-200">1</td>
                  <td className="px-3 py-2 border-b border-gray-200">
                    <span className="font-medium">{data.material_name}</span>
                    {data.material_type && <div className="text-[10px] text-gray-400 mt-0.5">Type: {data.material_type}</div>}
                    {data.category_name && <div className="text-[10px] text-gray-400">Category: {data.category_name}</div>}
                  </td>
                  {data.hsn_code && <td className="px-3 py-2 border-b border-gray-200 font-mono text-xs">{data.hsn_code}</td>}
                  <td className="px-3 py-2 border-b border-gray-200 text-center font-bold text-sm">{data.quantity}</td>
                  <td className="px-3 py-2 border-b border-gray-200">{data.unit || 'pcs'}</td>
                  {data.condition && <td className="px-3 py-2 border-b border-gray-200 capitalize">{data.condition}</td>}
                  {data.rate && (
                    <>
                      <td className="px-3 py-2 border-b border-gray-200 text-right">{data.rate.toFixed(2)}</td>
                      <td className="px-3 py-2 border-b border-gray-200 text-right font-bold">{(data.rate * data.quantity).toFixed(2)}</td>
                    </>
                  )}
                  <td className="px-3 py-2 border-b border-gray-200">
                    {data.serial_numbers?.length ? <span className="font-mono text-[10px]">{data.serial_numbers.join(', ')}</span> : '-'}
                  </td>
                </tr>
                {data.rate && (
                  <tr>
                    <td colSpan={3 + (data.condition ? 1 : 0) + 1} className="px-3 py-2 text-right font-bold border-b-0">Total:</td>
                    <td className="px-3 py-2 text-right font-bold text-sm border-b-0" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>₹ {(data.rate * data.quantity).toFixed(2)}</td>
                    <td className="border-b-0"></td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Remarks */}
            {data.remarks && (
              <div className="px-5 py-3 border-t border-gray-200">
                <div className="font-semibold text-[11px] text-gray-500 mb-1.5">Remarks / Special Instructions:</div>
                <div className="bg-gray-50 p-2.5 border rounded text-[11px] italic min-h-[28px]">{data.remarks}</div>
              </div>
            )}

            {/* Terms */}
            <div className="px-5 py-2 border-t border-gray-200 text-[9px] text-gray-400">
              <span className="font-bold text-[10px] text-gray-500">Terms & Conditions: </span>
              1. Goods received in good condition unless noted above. 2. This challan is not a tax invoice. 3. All disputes subject to Bhopal jurisdiction.
            </div>

            {/* Grow space to push sigs down */}
            <div className="flex-1 min-h-[60px]" />

            {/* Signatures */}
            <div className="flex justify-between px-5 gap-6 pb-4 pt-2">
              {sigBlock('issued_by', 'Prepared / Issued By', '(Store In-Charge)')}
              {sigBlock('received_by', 'Received By', "(Receiver's Name & Sign)")}
              {sigBlock('authorized_by', 'Authorized By', '(Management)')}
            </div>

            {/* Footer */}
            <div className="text-center py-2 bg-gray-50 border-t border-gray-200 text-[9px] text-gray-400">
              Computer-generated document. No signature required if digitally authorized. © {new Date().getFullYear()} {COMPANY.name}
            </div>
          </div>
        </div>

        <DialogFooter className="p-4 pt-2 gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="h-4 w-4 mr-1" /> Close
          </Button>
          <Button size="sm" onClick={handlePrint} style={{ background: ORBIT.teal }} className="hover:opacity-90 text-white">
            <Printer className="h-4 w-4 mr-1" /> Print Challan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
