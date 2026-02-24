import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Printer } from 'lucide-react';
import { format } from 'date-fns';
import orbitLogo from '@/assets/orbit-logo.png';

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

const COMPANY_INFO = {
  name: 'Orbit Engineering Solutions',
  address: 'First Floor, Shalimar Enclave,\n12/2, E-3, Arera Colony,\nBhopal, Madhya Pradesh – 462016',
  phone: '7024128029',
  email: 'info@orbitengineerings.com',
  gstin: '23ANXPT9658H1ZY',
  logo: orbitLogo
};

export const IssueSlip = ({ open, onClose, data }: Props) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!data) return null;

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups for printing');
      return;
    }

    const logoImg = document.getElementById('issue-slip-logo') as HTMLImageElement;
    let logoSrc = '';
    if (logoImg) {
      const canvas = document.createElement('canvas');
      canvas.width = logoImg.naturalWidth;
      canvas.height = logoImg.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(logoImg, 0, 0);
        logoSrc = canvas.toDataURL('image/jpeg');
      }
    }

    const formattedDate = data.transaction_date
      ? format(new Date(data.transaction_date), 'dd/MM/yyyy')
      : format(new Date(), 'dd/MM/yyyy');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Issue Slip - ${data.challan_number}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; background: white; color: #333; }
            .container { max-width: 800px; margin: 0 auto; border: 2px solid #333; padding: 20px; }
            .header { display: flex; align-items: center; border-bottom: 2px solid #333; padding-bottom: 15px; margin-bottom: 15px; }
            .logo-container { width: 80px; margin-right: 20px; }
            .logo-container img { width: 100%; height: auto; }
            .company-info { flex: 1; }
            .company-name { font-size: 22px; font-weight: bold; color: #0891b2; margin-bottom: 4px; }
            .company-details { font-size: 10px; color: #666; line-height: 1.4; }
            .title { font-size: 18px; font-weight: bold; text-align: center; background: #e8f5e9; padding: 8px; margin: 15px 0; border: 1px solid #333; color: #2e7d32; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 15px; }
            .info-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #eee; }
            .info-label { font-weight: bold; color: #555; font-size: 12px; }
            .info-value { text-align: right; font-size: 12px; }
            .section-title { font-weight: bold; background: #e8e8e8; padding: 6px 10px; margin: 12px 0 8px; border-left: 4px solid #2e7d32; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin: 10px 0; }
            th, td { border: 1px solid #333; padding: 8px; text-align: left; font-size: 12px; }
            th { background: #f0f0f0; font-weight: bold; }
            .serial-numbers { font-family: monospace; font-size: 11px; }
            .signature-section { display: flex; justify-content: space-between; margin-top: 50px; }
            .signature-box { width: 30%; text-align: center; }
            .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; font-size: 11px; }
            .footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px dashed #999; font-size: 10px; color: #666; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo-container">
                <img src="${logoSrc || COMPANY_INFO.logo}" alt="Logo" />
              </div>
              <div class="company-info">
                <div class="company-name">${COMPANY_INFO.name}</div>
                <div class="company-details">
                  ${COMPANY_INFO.address.replace(/\n/g, '<br />')}
                  <br />Phone: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}
                  <div style="font-weight:bold; margin-top:2px;">GSTIN: ${COMPANY_INFO.gstin}</div>
                </div>
              </div>
            </div>

            <div class="title">MATERIAL ISSUE SLIP</div>

            <div class="info-grid">
              <div class="info-row">
                <span class="info-label">Issue Slip No:</span>
                <span class="info-value" style="font-family:monospace; font-weight:bold; color:#2e7d32;">${data.challan_number}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Date:</span>
                <span class="info-value">${formattedDate}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Time:</span>
                <span class="info-value">${format(new Date(), 'hh:mm a')}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Issued To:</span>
                <span class="info-value" style="font-weight:bold;">${data.issued_to_name}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Type:</span>
                <span class="info-value">${data.issued_to_type === 'site' ? 'Site' : 'Employee'}</span>
              </div>
              ${data.purpose ? `<div class="info-row"><span class="info-label">Purpose:</span><span class="info-value">${data.purpose}</span></div>` : ''}
              <div class="info-row">
                <span class="info-label">Issued By:</span>
                <span class="info-value">${data.issued_by || '-'}</span>
              </div>
              ${data.from_location ? `<div class="info-row"><span class="info-label">From Location:</span><span class="info-value">${data.from_location}</span></div>` : ''}
            </div>

            <div class="section-title">Material Details</div>
            <table>
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Material</th>
                  <th style="text-align:center;">Quantity</th>
                  <th>Unit</th>
                  <th>Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td style="font-weight:500;">${data.material_name}</td>
                  <td style="text-align:center; font-weight:bold;">${data.quantity}</td>
                  <td>${data.unit || 'pcs'}</td>
                  <td>${data.serial_numbers?.length ? `<span class="serial-numbers">${data.serial_numbers.join(', ')}</span>` : '-'}</td>
                </tr>
              </tbody>
            </table>

            ${data.remarks ? `<div style="margin-top:10px;"><strong style="font-size:12px;">Remarks:</strong><div style="background:#f9f9f9; padding:8px; border:1px solid #ddd; border-radius:4px; margin-top:4px; font-size:12px; font-style:italic;">${data.remarks}</div></div>` : ''}

            <div class="signature-section">
              <div class="signature-box"><div class="signature-line">Issued By</div></div>
              <div class="signature-box"><div class="signature-line">Received By</div></div>
              <div class="signature-box"><div class="signature-line">Authorized By</div></div>
            </div>

            <div class="footer">
              This is a computer-generated document. Please verify all details before acceptance.
              <br />© ${new Date().getFullYear()} ${COMPANY_INFO.name}
            </div>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 250);
  };

  const formattedDate = data.transaction_date
    ? format(new Date(data.transaction_date), 'dd/MM/yyyy')
    : format(new Date(), 'dd/MM/yyyy');

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Issue Slip Preview
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef} className="bg-white p-4 text-foreground">
          <div className="border-2 border-gray-800 p-5">
            {/* Header */}
            <div className="flex items-center border-b-2 border-gray-800 pb-4 mb-4">
              <div className="w-20 mr-4">
                <img id="issue-slip-logo" src={COMPANY_INFO.logo} alt="Logo" className="w-full h-auto" crossOrigin="anonymous" />
              </div>
              <div className="flex-1">
                <div className="text-xl font-bold text-cyan-600">{COMPANY_INFO.name}</div>
                <div className="text-xs text-muted-foreground leading-relaxed">
                  {COMPANY_INFO.address.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}
                  Phone: {COMPANY_INFO.phone} | Email: {COMPANY_INFO.email}
                  <div className="font-bold text-foreground mt-1">GSTIN: {COMPANY_INFO.gstin}</div>
                </div>
              </div>
            </div>

            {/* Title */}
            <div className="text-lg font-bold text-center bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 p-2 border border-gray-800 my-4">
              MATERIAL ISSUE SLIP
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                <span className="font-semibold text-muted-foreground">Issue Slip No:</span>
                <span className="font-mono font-bold text-green-700">{data.challan_number}</span>
              </div>
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                <span className="font-semibold text-muted-foreground">Date:</span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                <span className="font-semibold text-muted-foreground">Issued To:</span>
                <span className="font-bold">{data.issued_to_name}</span>
              </div>
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                <span className="font-semibold text-muted-foreground">Type:</span>
                <span>{data.issued_to_type === 'site' ? 'Site' : 'Employee'}</span>
              </div>
              {data.purpose && (
                <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                  <span className="font-semibold text-muted-foreground">Purpose:</span>
                  <span>{data.purpose}</span>
                </div>
              )}
              <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                <span className="font-semibold text-muted-foreground">Issued By:</span>
                <span>{data.issued_by || '-'}</span>
              </div>
              {data.from_location && (
                <div className="flex justify-between border-b border-dashed border-gray-300 pb-1">
                  <span className="font-semibold text-muted-foreground">From Location:</span>
                  <span>{data.from_location}</span>
                </div>
              )}
            </div>

            {/* Material Table */}
            <table className="w-full border-collapse my-4">
              <thead>
                <tr>
                  <th className="border border-gray-800 p-2 bg-muted text-left text-sm">S.No</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left text-sm">Material</th>
                  <th className="border border-gray-800 p-2 bg-muted text-center text-sm">Qty</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left text-sm">Unit</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left text-sm">Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-800 p-2 text-sm">1</td>
                  <td className="border border-gray-800 p-2 text-sm font-medium">{data.material_name}</td>
                  <td className="border border-gray-800 p-2 text-sm text-center font-bold">{data.quantity}</td>
                  <td className="border border-gray-800 p-2 text-sm">{data.unit || 'pcs'}</td>
                  <td className="border border-gray-800 p-2 text-sm">
                    {data.serial_numbers?.length ? (
                      <span className="font-mono text-xs">{data.serial_numbers.join(', ')}</span>
                    ) : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {data.remarks && (
              <div className="mt-3">
                <div className="font-semibold text-sm mb-1">Remarks:</div>
                <div className="bg-gray-50 dark:bg-muted p-2 border rounded italic text-sm">{data.remarks}</div>
              </div>
            )}

            {/* Signatures */}
            <div className="flex justify-between mt-12 pt-4">
              <div className="w-[28%] text-center">
                <div className="border-t border-gray-800 mt-12 pt-1 text-xs">Issued By</div>
              </div>
              <div className="w-[28%] text-center">
                <div className="border-t border-gray-800 mt-12 pt-1 text-xs">Received By</div>
              </div>
              <div className="w-[28%] text-center">
                <div className="border-t border-gray-800 mt-12 pt-1 text-xs">Authorized By</div>
              </div>
            </div>

            <div className="text-center mt-6 pt-3 border-t border-dashed border-gray-400 text-[10px] text-muted-foreground">
              Computer-generated document. Verify all details before acceptance. © {new Date().getFullYear()} {COMPANY_INFO.name}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={handlePrint} className="bg-green-600 hover:bg-green-700">
            <Printer className="h-4 w-4 mr-2" />
            Print Issue Slip
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
