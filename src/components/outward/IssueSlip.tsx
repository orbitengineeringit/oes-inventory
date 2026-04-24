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

interface IssueSlipData {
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
  employee_designation?: string;
  condition?: string;
  material_type?: string;
  category_name?: string;
  hsn_code?: string;
  expected_return_date?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: IssueSlipData | null;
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

export const IssueSlip = ({ open, onClose, data }: Props) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [signatures, setSignatures] = useState<Signature[]>([]);

  useEffect(() => {
    if (open) {
      supabase.from('signatures').select('*').eq('is_active', true).then(async ({ data }) => {
        const sigs = (data as Signature[]) || [];
        const withSigned = await Promise.all(sigs.map(async (s) => {
          try {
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
    ['Issue Slip No.', data.challan_number],
    ['Date', fmtDate],
    ['Time', fmtTime],
    ['Issued By', data.issued_by || '-'],
    ...(data.from_location ? [['Store / Location', data.from_location] as [string, string]] : []),
    ...(data.purpose ? [['Purpose', data.purpose] as [string, string]] : []),
    ...(data.expected_return_date ? [['Expected Return', format(new Date(data.expected_return_date), 'dd/MM/yyyy')] as [string, string]] : []),
  ];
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

    const logoImg = document.getElementById('issue-slip-logo') as HTMLImageElement;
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

    pw.document.write(`<!DOCTYPE html><html><head><title>Issue Slip - ${escHtml(data.challan_number)}</title>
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
.emp-box{padding:10px 20px;background:#fafafa;border-bottom:1px solid #e0e0e0}
.emp-name{font-size:15px;font-weight:bold;color:#333}
.emp-sub{font-size:11px;color:#666;margin-top:3px}
table{width:100%;border-collapse:collapse}
th{background:${ORBIT.bgTeal};color:${ORBIT.teal};font-size:12px;padding:8px 14px;text-align:left;border-bottom:2px solid ${ORBIT.teal};font-weight:600}
td{padding:8px 14px;font-size:12px;border-bottom:1px solid #e0e0e0}
.mono{font-family:'Courier New',monospace;font-size:11px}
.remarks{padding:10px 20px;border-top:1px solid #e0e0e0}
.remarks-title{font-weight:bold;font-size:11px;color:#555;margin-bottom:4px}
.remarks-text{background:#fafafa;padding:8px 12px;border:1px solid #e8e8e8;border-radius:3px;font-size:11px;font-style:italic;min-height:30px}
.content-grow{flex:1}
.ack{padding:10px 20px;border-top:1px solid #e0e0e0;font-size:11px;color:#555}
.ack b{color:#333}
.sig-section{display:flex;justify-content:space-between;padding:20px 20px 16px;gap:20px}
.sig-box{flex:1;text-align:center}
.sig-space{min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.sig-img{height:50px;object-fit:contain;margin-bottom:4px}
.sig-name{font-size:11px;font-weight:bold}
.sig-desg{font-size:9px;color:#666}
.sig-line{border-top:1px solid #555;margin-top:12px;padding-top:5px;font-size:11px;font-weight:bold}
.sig-sub{font-size:9px;color:#666}
.footer{text-align:center;padding:8px;background:#f8f8f8;border-top:1px solid #e0e0e0;font-size:9px;color:#888}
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
  <div class="title-bar">MATERIAL ISSUE SLIP</div>
  <div class="info-grid">${infoHtml}</div>
  <div class="section-hdr">Issued To (Employee)</div>
  <div class="emp-box">
    <div class="emp-name">${escHtml(data.issued_to_name)}</div>
    ${data.employee_designation ? `<div class="emp-sub">Designation: ${escHtml(data.employee_designation)}</div>` : ''}
  </div>
  <div class="section-hdr">Material Details</div>
  <table>
    <thead><tr><th style="width:40px">#</th><th>Material Description</th>${data.hsn_code ? '<th>HSN Code</th>' : ''}<th style="text-align:center;width:60px">Qty</th><th style="width:60px">Unit</th>${data.condition ? '<th>Condition</th>' : ''}<th>Serial / ID Numbers</th></tr></thead>
    <tbody>
      <tr>
        <td>1</td>
         <td style="font-weight:500">${escHtml(data.material_name)}${data.material_type ? `<div style="font-size:10px;color:#888;margin-top:2px">Type: ${escHtml(data.material_type)}</div>` : ''}${data.category_name ? `<div style="font-size:10px;color:#888">Category: ${escHtml(data.category_name)}</div>` : ''}</td>
         ${data.hsn_code ? `<td style="font-family:monospace;font-size:12px">${escHtml(data.hsn_code)}</td>` : ''}
         <td style="text-align:center;font-weight:bold;font-size:14px">${data.quantity}</td>
        <td>${escHtml(data.unit || 'pcs')}</td>
        ${data.condition ? `<td style="text-transform:capitalize">${escHtml(data.condition)}</td>` : ''}
        <td>${data.serial_numbers?.length ? `<span class="mono">${escHtml(data.serial_numbers.join(', '))}</span>` : '-'}</td>
      </tr>
    </tbody>
  </table>
  ${data.remarks ? `<div class="remarks"><div class="remarks-title">Remarks:</div><div class="remarks-text">${escHtml(data.remarks)}</div></div>` : ''}
  <div class="ack"><b>Acknowledgement:</b> I hereby acknowledge receipt of the above materials in good condition and agree to return them when required or upon completion of the assigned task.</div>
  <div class="content-grow"></div>
  <div class="sig-section">
    ${sigHtml('issued_by', 'Issued By', '(Store In-Charge)')}
    ${sigHtml('received_by', 'Received By', '(Employee Signature)')}
    ${sigHtml('authorized_by', 'Authorized By', '(Management)')}
  </div>
  <div class="footer">This is a computer-generated document. © ${new Date().getFullYear()} ${COMPANY.name} | For internal use only</div>
</div></body></html>`);

    pw.document.close();
    pw.focus();
    setTimeout(() => { pw.print(); pw.close(); }, 400);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[860px] max-h-[92vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-2">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Printer className="h-4 w-4" style={{ color: ORBIT.teal }} />
            Material Issue Slip Preview
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef} className="bg-white mx-4 mb-2">
          <div className="overflow-hidden rounded" style={{ border: `2px solid ${ORBIT.teal}`, minHeight: '900px', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <div className="flex items-center p-4" style={{ background: `linear-gradient(135deg, ${ORBIT.bgTeal}, ${ORBIT.lightTeal})`, borderBottom: `2px solid ${ORBIT.teal}` }}>
              <div className="w-[72px] mr-4 flex-shrink-0">
                <img id="issue-slip-logo" src={COMPANY.logo} alt="Logo" className="w-full h-auto" crossOrigin="anonymous" loading="eager" />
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

            {/* Title */}
            <div className="text-white text-center py-2.5 text-base font-bold tracking-widest" style={{ background: `linear-gradient(135deg, ${ORBIT.darkBlue}, ${ORBIT.teal})` }}>
              MATERIAL ISSUE SLIP
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 text-xs">
              {infoRows.map(([label, val], i) => (
                <div key={i} className={`flex justify-between px-5 py-2 border-b border-gray-200 ${i % 2 === 0 ? 'border-r' : ''}`}>
                  {label ? (
                    <>
                      <span className="font-semibold text-gray-500">{label}:</span>
                      <span className={label === 'Issue Slip No.' ? 'font-mono font-bold' : 'font-medium'} style={label === 'Issue Slip No.' ? { color: ORBIT.teal } : undefined}>{val}</span>
                    </>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Employee */}
            <div className="px-5 py-1.5 text-xs font-bold border-b border-gray-200 uppercase tracking-wide" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              Issued To (Employee)
            </div>
            <div className="px-5 py-3 border-b border-gray-200 bg-gray-50/50">
              <div className="font-bold text-sm">{data.issued_to_name}</div>
              {data.employee_designation && <div className="text-[11px] text-gray-500 mt-1">Designation: {data.employee_designation}</div>}
            </div>

            {/* Material Table */}
            <div className="px-5 py-1.5 text-xs font-bold border-b border-gray-200 uppercase tracking-wide" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              Material Details
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: ORBIT.bgTeal }}>
                  <th className="px-3 py-2 text-left font-semibold w-10" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>#</th>
                  <th className="px-3 py-2 text-left font-semibold" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Material Description</th>
                  {data.hsn_code && <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>HSN Code</th>}
                  <th className="px-3 py-2 text-center font-semibold w-14" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Qty</th>
                  <th className="px-3 py-2 text-left font-semibold w-14" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Unit</th>
                  {data.condition && <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Condition</th>}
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
                  <td className="px-3 py-2 border-b border-gray-200">
                    {data.serial_numbers?.length ? <span className="font-mono text-[10px]">{data.serial_numbers.join(', ')}</span> : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Remarks */}
            {data.remarks && (
              <div className="px-5 py-3 border-t border-gray-200">
                <div className="font-semibold text-[11px] text-gray-500 mb-1.5">Remarks:</div>
                <div className="bg-gray-50 p-2.5 border rounded text-[11px] italic min-h-[28px]">{data.remarks}</div>
              </div>
            )}

            {/* Acknowledgement */}
            <div className="px-5 py-3 border-t border-gray-200 text-[11px] text-gray-600">
              <span className="font-bold text-gray-700">Acknowledgement: </span>
              I hereby acknowledge receipt of the above materials in good condition and agree to return them when required or upon completion of the assigned task.
            </div>

            {/* Grow space */}
            <div className="flex-1 min-h-[60px]" />

            {/* Signatures */}
            <div className="flex justify-between px-5 gap-6 pb-4 pt-2">
              {sigBlock('issued_by', 'Issued By', '(Store In-Charge)')}
              {sigBlock('received_by', 'Received By', '(Employee Signature)')}
              {sigBlock('authorized_by', 'Authorized By', '(Management)')}
            </div>

            {/* Footer */}
            <div className="text-center py-2 bg-gray-50 border-t border-gray-200 text-[9px] text-gray-400">
              Computer-generated document. © {new Date().getFullYear()} {COMPANY.name} | For internal use only
            </div>
          </div>
        </div>

        <DialogFooter className="p-4 pt-2 gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="h-4 w-4 mr-1" /> Close
          </Button>
          <Button size="sm" onClick={handlePrint} style={{ background: ORBIT.teal }} className="hover:opacity-90 text-white">
            <Printer className="h-4 w-4 mr-1" /> Print Issue Slip
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
