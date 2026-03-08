import { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Printer, X } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import orbitLogo from '@/assets/orbit-logo.png';

// Preload logo immediately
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

// Orbit brand colors from logo
const ORBIT = {
  teal: '#0891b2',
  darkBlue: '#1a5276',
  lightTeal: '#e0f7fa',
  bgTeal: '#f0fdfa',
};

const COMPANY_INFO = {
  name: 'Orbit Engineering Solutions',
  address: 'First Floor, Shalimar Enclave, 12/2, E-3, Arera Colony, Bhopal, Madhya Pradesh – 462016',
  phone: '7024128029',
  email: 'info@orbitengineerings.com',
  gstin: '23ANXPT9658H1ZY',
  logo: orbitLogo
};

export const IssueSlip = ({ open, onClose, data }: Props) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [signatures, setSignatures] = useState<Signature[]>([]);

  useEffect(() => {
    if (open) {
      supabase.from('signatures').select('*').eq('is_active', true).then(({ data }) => {
        setSignatures((data as Signature[]) || []);
      });
    }
  }, [open]);

  if (!data) return null;

  const getSigForRole = (role: string) => signatures.find(s => s.role === role);

  const formattedDate = data.transaction_date
    ? format(new Date(data.transaction_date), 'dd/MM/yyyy')
    : format(new Date(), 'dd/MM/yyyy');

  const renderSignatureBlock = (role: string, label: string, subLabel: string) => {
    const sig = getSigForRole(role);
    return (
      <div className="text-center w-[30%]">
        {sig ? (
          <div className="flex flex-col items-center">
            <img src={sig.image_url} alt={sig.name} className="h-10 object-contain mb-1" />
            <div className="text-[11px] font-semibold">{sig.name}</div>
            {sig.designation && <div className="text-[9px] text-gray-500">{sig.designation}</div>}
          </div>
        ) : (
          <div className="h-12" />
        )}
        <div className="border-t border-gray-800 mt-2 pt-1 text-[11px] font-semibold">{label}</div>
        <div className="text-[9px] text-gray-500">{subLabel}</div>
      </div>
    );
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) { alert('Please allow popups for printing'); return; }

    const logoImg = document.getElementById('issue-slip-logo') as HTMLImageElement;
    let logoSrc = '';
    if (logoImg && logoImg.complete) {
      const canvas = document.createElement('canvas');
      canvas.width = logoImg.naturalWidth;
      canvas.height = logoImg.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) { ctx.drawImage(logoImg, 0, 0); logoSrc = canvas.toDataURL('image/png'); }
    }

    const sigHtml = (role: string, label: string, subLabel: string) => {
      const sig = getSigForRole(role);
      return `
        <div class="sig-box">
          ${sig ? `
            <img src="${sig.image_url}" class="sig-img" />
            <div class="sig-name">${sig.name}</div>
            ${sig.designation ? `<div class="sig-desg">${sig.designation}</div>` : ''}
          ` : '<div style="height:48px"></div>'}
          <div class="sig-line">${label}</div>
          <div class="sig-sub">${subLabel}</div>
        </div>
      `;
    };

    printWindow.document.write(`<!DOCTYPE html><html><head><title>Issue Slip - ${data.challan_number}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,sans-serif;padding:15px;background:#fff;color:#333;font-size:12px}
.container{max-width:780px;margin:0 auto;border:2px solid ${ORBIT.teal};padding:0}
.header{display:flex;align-items:center;background:linear-gradient(135deg,${ORBIT.bgTeal},${ORBIT.lightTeal});padding:12px 16px;border-bottom:2px solid ${ORBIT.teal}}
.logo{width:70px;margin-right:14px}
.logo img{width:100%;height:auto}
.co-name{font-size:20px;font-weight:bold;color:${ORBIT.teal};margin-bottom:2px}
.co-det{font-size:9px;color:#555;line-height:1.4}
.co-det b{color:#333}
.title-bar{background:linear-gradient(135deg,${ORBIT.darkBlue},${ORBIT.teal});color:#fff;text-align:center;padding:7px;font-size:15px;font-weight:bold;letter-spacing:1px}
.info-section{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #e0e0e0}
.info-cell{padding:6px 14px;border-bottom:1px solid #f0f0f0;display:flex;justify-content:space-between;font-size:11px}
.info-cell:nth-child(odd){border-right:1px solid #f0f0f0}
.info-lbl{font-weight:600;color:#555}
.info-val{text-align:right;font-weight:500}
.section-hdr{background:${ORBIT.bgTeal};padding:5px 14px;font-weight:bold;font-size:11px;color:${ORBIT.teal};border-bottom:1px solid #e0e0e0;border-top:1px solid #e0e0e0}
.emp-box{padding:8px 14px;background:#fafafa;border-bottom:1px solid #e0e0e0}
.emp-name{font-size:14px;font-weight:bold;color:#333}
.emp-sub{font-size:10px;color:#666;margin-top:2px}
table{width:100%;border-collapse:collapse}
th{background:${ORBIT.bgTeal};color:${ORBIT.teal};font-size:11px;padding:6px 10px;text-align:left;border-bottom:2px solid ${ORBIT.teal}}
td{padding:6px 10px;font-size:11px;border-bottom:1px solid #e0e0e0}
.mono{font-family:monospace;font-size:10px}
.remarks{padding:8px 14px;border-top:1px solid #e0e0e0}
.remarks-title{font-weight:bold;font-size:10px;color:#555;margin-bottom:3px}
.remarks-text{background:#fafafa;padding:6px;border:1px solid #e8e8e8;border-radius:3px;font-size:10px;font-style:italic}
.sig-section{display:flex;justify-content:space-between;padding:12px 14px;margin-top:30px}
.sig-box{width:30%;text-align:center}
.sig-img{height:40px;object-fit:contain;margin-bottom:4px}
.sig-name{font-size:10px;font-weight:bold}
.sig-desg{font-size:8px;color:#666}
.sig-line{border-top:1px solid #333;margin-top:6px;padding-top:3px;font-size:10px;font-weight:bold}
.sig-sub{font-size:8px;color:#666}
.footer{text-align:center;padding:6px;background:#f8f8f8;border-top:1px solid #e0e0e0;font-size:8px;color:#888}
@media print{body{padding:0}.container{border:2px solid ${ORBIT.teal}}}
</style></head><body>
<div class="container">
  <div class="header">
    <div class="logo"><img src="${logoSrc || COMPANY_INFO.logo}" alt="Logo"/></div>
    <div>
      <div class="co-name">${COMPANY_INFO.name}</div>
      <div class="co-det">${COMPANY_INFO.address}<br/>Phone: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}<br/><b>GSTIN: ${COMPANY_INFO.gstin}</b></div>
    </div>
  </div>
  <div class="title-bar">MATERIAL ISSUE SLIP</div>
  <div class="info-section">
    <div class="info-cell"><span class="info-lbl">Issue Slip No:</span><span class="info-val" style="font-family:monospace;color:${ORBIT.teal};font-weight:bold">${data.challan_number}</span></div>
    <div class="info-cell"><span class="info-lbl">Date:</span><span class="info-val">${formattedDate}</span></div>
    <div class="info-cell"><span class="info-lbl">Time:</span><span class="info-val">${format(new Date(), 'hh:mm a')}</span></div>
    <div class="info-cell"><span class="info-lbl">Issued By:</span><span class="info-val">${data.issued_by || '-'}</span></div>
    ${data.from_location ? `<div class="info-cell"><span class="info-lbl">From Location:</span><span class="info-val">${data.from_location}</span></div>` : ''}
    ${data.purpose ? `<div class="info-cell"><span class="info-lbl">Purpose:</span><span class="info-val">${data.purpose}</span></div>` : ''}
  </div>
  <div class="section-hdr">ISSUED TO (Employee)</div>
  <div class="emp-box">
    <div class="emp-name">${data.issued_to_name}</div>
    ${data.employee_designation ? `<div class="emp-sub">Designation: ${data.employee_designation}</div>` : ''}
  </div>
  <div class="section-hdr">MATERIAL DETAILS</div>
  <table>
    <thead><tr><th>#</th><th>Material</th><th style="text-align:center">Qty</th><th>Unit</th><th>Serial Numbers</th></tr></thead>
    <tbody><tr><td>1</td><td style="font-weight:500">${data.material_name}</td><td style="text-align:center;font-weight:bold">${data.quantity}</td><td>${data.unit || 'pcs'}</td><td>${data.serial_numbers?.length ? `<span class="mono">${data.serial_numbers.join(', ')}</span>` : '-'}</td></tr></tbody>
  </table>
  ${data.remarks ? `<div class="remarks"><div class="remarks-title">Remarks:</div><div class="remarks-text">${data.remarks}</div></div>` : ''}
  <div class="sig-section">
    ${sigHtml('issued_by', 'Issued By', '(Store In-Charge)')}
    ${sigHtml('received_by', 'Received By', '(Employee Signature)')}
    ${sigHtml('authorized_by', 'Authorized By', '(Management)')}
  </div>
  <div class="footer">Computer-generated document. Verify all details before acceptance. © ${new Date().getFullYear()} ${COMPANY_INFO.name}</div>
</div></body></html>`);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 300);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[820px] max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-2">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Printer className="h-4 w-4" style={{ color: ORBIT.teal }} />
            Material Issue Slip Preview
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef} className="bg-white mx-4">
          <div className="overflow-hidden rounded" style={{ border: `2px solid ${ORBIT.teal}` }}>
            {/* Header */}
            <div className="flex items-center p-3" style={{ background: `linear-gradient(135deg, ${ORBIT.bgTeal}, ${ORBIT.lightTeal})`, borderBottom: `2px solid ${ORBIT.teal}` }}>
              <div className="w-16 mr-3">
                <img id="issue-slip-logo" src={COMPANY_INFO.logo} alt="Logo" className="w-full h-auto" crossOrigin="anonymous" loading="eager" />
              </div>
              <div className="flex-1">
                <div className="text-lg font-bold" style={{ color: ORBIT.teal }}>{COMPANY_INFO.name}</div>
                <div className="text-[10px] text-gray-500 leading-snug">
                  {COMPANY_INFO.address}
                  <br />Phone: {COMPANY_INFO.phone} | Email: {COMPANY_INFO.email}
                  <div className="font-bold text-gray-800 mt-0.5">GSTIN: {COMPANY_INFO.gstin}</div>
                </div>
              </div>
            </div>

            {/* Title */}
            <div className="text-white text-center py-1.5 text-sm font-bold tracking-wider" style={{ background: `linear-gradient(135deg, ${ORBIT.darkBlue}, ${ORBIT.teal})` }}>
              MATERIAL ISSUE SLIP
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 text-[11px]">
              <div className="flex justify-between px-3 py-1.5 border-b border-r border-gray-200">
                <span className="font-semibold text-gray-500">Issue Slip No:</span>
                <span className="font-mono font-bold" style={{ color: ORBIT.teal }}>{data.challan_number}</span>
              </div>
              <div className="flex justify-between px-3 py-1.5 border-b border-gray-200">
                <span className="font-semibold text-gray-500">Date:</span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between px-3 py-1.5 border-b border-r border-gray-200">
                <span className="font-semibold text-gray-500">Issued By:</span>
                <span>{data.issued_by || '-'}</span>
              </div>
              <div className="flex justify-between px-3 py-1.5 border-b border-gray-200">
                <span className="font-semibold text-gray-500">Purpose:</span>
                <span>{data.purpose || '-'}</span>
              </div>
              {data.from_location && (
                <>
                  <div className="flex justify-between px-3 py-1.5 border-b border-r border-gray-200">
                    <span className="font-semibold text-gray-500">From Location:</span>
                    <span>{data.from_location}</span>
                  </div>
                  <div className="border-b border-gray-200" />
                </>
              )}
            </div>

            {/* Issued To */}
            <div className="px-3 py-1 text-[11px] font-bold border-b border-gray-200" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              ISSUED TO (Employee)
            </div>
            <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
              <div className="font-semibold text-sm">{data.issued_to_name}</div>
              {data.employee_designation && <div className="text-[10px] text-gray-500">Designation: {data.employee_designation}</div>}
            </div>

            {/* Material Table */}
            <div className="px-3 py-1 text-[11px] font-bold border-b border-gray-200" style={{ background: ORBIT.bgTeal, color: ORBIT.teal }}>
              MATERIAL DETAILS
            </div>
            <table className="w-full text-[11px]">
              <thead>
                <tr style={{ background: ORBIT.bgTeal }}>
                  <th className="px-2 py-1.5 text-left font-semibold w-8" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>#</th>
                  <th className="px-2 py-1.5 text-left font-semibold" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Material</th>
                  <th className="px-2 py-1.5 text-center font-semibold w-12" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Qty</th>
                  <th className="px-2 py-1.5 text-left font-semibold w-12" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Unit</th>
                  <th className="px-2 py-1.5 text-left font-semibold" style={{ color: ORBIT.teal, borderBottom: `2px solid ${ORBIT.teal}` }}>Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-2 py-1.5 border-b border-gray-200">1</td>
                  <td className="px-2 py-1.5 border-b border-gray-200 font-medium">{data.material_name}</td>
                  <td className="px-2 py-1.5 border-b border-gray-200 text-center font-bold">{data.quantity}</td>
                  <td className="px-2 py-1.5 border-b border-gray-200">{data.unit || 'pcs'}</td>
                  <td className="px-2 py-1.5 border-b border-gray-200">
                    {data.serial_numbers?.length ? <span className="font-mono text-[10px]">{data.serial_numbers.join(', ')}</span> : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Remarks */}
            {data.remarks && (
              <div className="px-3 py-2 border-t border-gray-200">
                <div className="font-semibold text-[10px] text-gray-500 mb-1">Remarks:</div>
                <div className="bg-gray-50 p-1.5 border rounded text-[10px] italic">{data.remarks}</div>
              </div>
            )}

            {/* Signatures */}
            <div className="flex justify-between px-3 pt-6 pb-3 mt-4">
              {renderSignatureBlock('issued_by', 'Issued By', '(Store In-Charge)')}
              {renderSignatureBlock('received_by', 'Received By', '(Employee Signature)')}
              {renderSignatureBlock('authorized_by', 'Authorized By', '(Management)')}
            </div>

            {/* Footer */}
            <div className="text-center py-1.5 bg-gray-50 border-t border-gray-200 text-[8px] text-gray-400">
              Computer-generated document. Verify all details before acceptance. © {new Date().getFullYear()} {COMPANY_INFO.name}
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
