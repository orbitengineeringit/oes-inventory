import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Printer, X } from 'lucide-react';
import { format } from 'date-fns';
import orbitLogo from '@/assets/orbit-logo.jpeg';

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
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: ChallanData | null;
}

// Company Information - Hardcoded as per requirements
const COMPANY_INFO = {
  name: 'Orbit Engineering Solutions',
  address: 'First Floor, Shalimar Enclave,\n12/2, E-3, Arera Colony,\nBhopal, Madhya Pradesh – 462016',
  phone: '7024128029',
  email: 'info@orbitengineerings.com',
  gstin: '23ANXPT9658H1ZY',
  logo: orbitLogo
};

export const DeliveryChallan = ({ open, onClose, data }: Props) => {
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

    // Convert logo to base64 for print
    const logoImg = document.getElementById('challan-logo') as HTMLImageElement;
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

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Delivery Challan - ${data.challan_number}</title>
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              padding: 20px;
              background: white;
              color: #333;
            }
            .challan-container {
              max-width: 800px;
              margin: 0 auto;
              border: 2px solid #333;
              padding: 20px;
            }
            .header {
              display: flex;
              align-items: center;
              border-bottom: 2px solid #333;
              padding-bottom: 15px;
              margin-bottom: 15px;
            }
            .logo-container {
              width: 100px;
              margin-right: 20px;
            }
            .logo-container img {
              width: 100%;
              height: auto;
            }
            .company-info {
              flex: 1;
            }
            .company-name {
              font-size: 24px;
              font-weight: bold;
              color: #0891b2;
              margin-bottom: 5px;
            }
            .company-details {
              font-size: 11px;
              color: #666;
              line-height: 1.4;
            }
            .gstin {
              font-weight: bold;
              color: #333;
              margin-top: 3px;
            }
            .challan-title {
              font-size: 18px;
              font-weight: bold;
              text-align: center;
              background: #f0f0f0;
              padding: 8px;
              margin: 15px 0;
              border: 1px solid #333;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 10px;
              margin-bottom: 15px;
            }
            .info-row {
              display: flex;
              justify-content: space-between;
              padding: 5px 0;
            }
            .info-label {
              font-weight: bold;
              color: #555;
            }
            .info-value {
              text-align: right;
            }
            .section-title {
              font-weight: bold;
              background: #e8e8e8;
              padding: 8px;
              margin: 15px 0 10px 0;
              border-left: 4px solid #0891b2;
            }
            .issued-to-box {
              padding: 12px;
              background: #f9f9f9;
              border-radius: 4px;
              border: 1px solid #ddd;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 15px 0;
            }
            th, td {
              border: 1px solid #333;
              padding: 10px;
              text-align: left;
            }
            th {
              background: #f0f0f0;
              font-weight: bold;
            }
            .serial-numbers {
              font-family: monospace;
              font-size: 11px;
              color: #555;
            }
            .signature-section {
              display: flex;
              justify-content: space-between;
              margin-top: 50px;
              padding-top: 20px;
            }
            .signature-box {
              width: 45%;
              text-align: center;
            }
            .signature-line {
              border-top: 1px solid #333;
              margin-top: 50px;
              padding-top: 5px;
            }
            .footer {
              text-align: center;
              margin-top: 30px;
              padding-top: 15px;
              border-top: 1px dashed #999;
              font-size: 11px;
              color: #666;
            }
            .remarks-box {
              background: #f9f9f9;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 4px;
              margin-top: 10px;
              font-style: italic;
            }
            @media print {
              body { padding: 0; }
              .challan-container { border: 2px solid #000; }
            }
          </style>
        </head>
        <body>
          <div class="challan-container">
            <!-- Header with Logo -->
            <div class="header">
              <div class="logo-container">
                <img src="${logoSrc || COMPANY_INFO.logo}" alt="Orbit Logo" />
              </div>
              <div class="company-info">
                <div class="company-name">${COMPANY_INFO.name}</div>
                <div class="company-details">
                  ${COMPANY_INFO.address.replace(/\n/g, '<br />')}
                  <br />
                  Phone: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}
                  <div class="gstin">GSTIN: ${COMPANY_INFO.gstin}</div>
                </div>
              </div>
            </div>

            <!-- Challan Title -->
            <div class="challan-title">DELIVERY CHALLAN</div>

            <!-- Challan Info -->
            <div class="info-grid">
              <div class="info-row">
                <span class="info-label">Challan No:</span>
                <span class="info-value" style="font-family: monospace; font-weight: bold; color: #0891b2;">${data.challan_number}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Date:</span>
                <span class="info-value">${format(new Date(data.transaction_date || new Date()), 'dd/MM/yyyy')}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Time:</span>
                <span class="info-value">${format(new Date(), 'hh:mm a')}</span>
              </div>
              ${data.po_number ? `
              <div class="info-row">
                <span class="info-label">PO No:</span>
                <span class="info-value">${data.po_number}</span>
              </div>
              ` : ''}
            </div>

            <!-- Issued To Section -->
            <div class="section-title">Issued To (${data.issued_to_type === 'site' ? 'Site' : 'Employee'})</div>
            <div class="issued-to-box">
              <div style="font-weight: bold; font-size: 16px;">${data.issued_to_name}</div>
              ${data.purpose ? `<div style="font-size: 12px; color: #666;">Purpose: ${data.purpose}</div>` : ''}
            </div>

            <!-- Material Details Table -->
            <div class="section-title">Material Details</div>
            <table>
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Material</th>
                  <th style="text-align: center;">Quantity</th>
                  <th>Unit</th>
                  <th>Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td style="font-weight: 500;">${data.material_name}</td>
                  <td style="text-align: center; font-weight: bold;">${data.quantity}</td>
                  <td>${data.unit || 'pcs'}</td>
                  <td>
                    ${data.serial_numbers && data.serial_numbers.length > 0 
                      ? `<span class="serial-numbers">${data.serial_numbers.join(', ')}</span>` 
                      : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            <!-- Additional Info -->
            <div class="info-grid">
              <div class="info-row">
                <span class="info-label">Issued By:</span>
                <span class="info-value">${data.issued_by || '-'}</span>
              </div>
              ${data.from_location ? `
              <div class="info-row">
                <span class="info-label">From Location:</span>
                <span class="info-value">${data.from_location}</span>
              </div>
              ` : ''}
            </div>

            ${data.remarks ? `
            <div style="margin-top: 15px;">
              <div style="font-weight: bold; margin-bottom: 5px;">Remarks:</div>
              <div class="remarks-box">${data.remarks}</div>
            </div>
            ` : ''}

            <!-- Signature Section -->
            <div class="signature-section">
              <div class="signature-box">
                <div class="signature-line">Received By</div>
                <div style="font-size: 10px; color: #666; margin-top: 3px;">(Name & Signature)</div>
              </div>
              <div class="signature-box">
                <div class="signature-line">Authorized By</div>
                <div style="font-size: 10px; color: #666; margin-top: 3px;">(Store In-Charge)</div>
              </div>
            </div>

            <!-- Footer -->
            <div class="footer">
              This is a computer-generated document. Please verify all details before acceptance.
              <br />
              © ${new Date().getFullYear()} ${COMPANY_INFO.name} - All Rights Reserved
            </div>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const formattedDate = data.transaction_date 
    ? format(new Date(data.transaction_date), 'dd/MM/yyyy')
    : format(new Date(), 'dd/MM/yyyy');

  const currentTime = format(new Date(), 'hh:mm a');

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Delivery Challan Preview
          </DialogTitle>
        </DialogHeader>

        {/* Printable Content */}
        <div ref={printRef} className="bg-white p-4">
          <div className="challan-container border-2 border-gray-800 p-5">
            {/* Header with Logo */}
            <div className="header flex items-center border-b-2 border-gray-800 pb-4 mb-4">
              <div className="logo-container w-24 mr-5">
                <img 
                  id="challan-logo"
                  src={COMPANY_INFO.logo} 
                  alt="Orbit Logo" 
                  className="w-full h-auto"
                  crossOrigin="anonymous"
                />
              </div>
              <div className="company-info flex-1">
                <div className="company-name text-2xl font-bold text-cyan-600 mb-1">
                  {COMPANY_INFO.name}
                </div>
                <div className="company-details text-xs text-muted-foreground leading-relaxed">
                  {COMPANY_INFO.address.split('\n').map((line, i) => (
                    <span key={i}>{line}<br /></span>
                  ))}
                  Phone: {COMPANY_INFO.phone} | Email: {COMPANY_INFO.email}
                  <div className="font-bold text-foreground mt-1">GSTIN: {COMPANY_INFO.gstin}</div>
                </div>
              </div>
            </div>

            {/* Challan Title */}
            <div className="challan-title text-lg font-bold text-center bg-muted p-2 border border-gray-800 my-4">
              DELIVERY CHALLAN
            </div>

            {/* Challan Info */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="info-row flex justify-between">
                <span className="info-label font-semibold">Challan No:</span>
                <span className="info-value font-mono font-bold text-cyan-600">{data.challan_number}</span>
              </div>
              <div className="info-row flex justify-between">
                <span className="info-label font-semibold">Date:</span>
                <span className="info-value">{formattedDate}</span>
              </div>
              <div className="info-row flex justify-between">
                <span className="info-label font-semibold">Time:</span>
                <span className="info-value">{currentTime}</span>
              </div>
              {data.po_number && (
                <div className="info-row flex justify-between">
                  <span className="info-label font-semibold">PO No:</span>
                  <span className="info-value">{data.po_number}</span>
                </div>
              )}
            </div>

            {/* Issued To Section */}
            <div className="section-title bg-muted p-2 border-l-4 border-cyan-600 mt-4 font-bold">
              Issued To ({data.issued_to_type === 'site' ? 'Site' : 'Employee'})
            </div>
            <div className="p-3 bg-gray-50 rounded border border-gray-200">
              <div className="font-semibold text-lg">{data.issued_to_name}</div>
              {data.purpose && (
                <div className="text-sm text-muted-foreground">Purpose: {data.purpose}</div>
              )}
            </div>

            {/* Material Details Table */}
            <div className="section-title bg-muted p-2 border-l-4 border-cyan-600 mt-4 font-bold">
              Material Details
            </div>
            <table className="w-full border-collapse my-4">
              <thead>
                <tr>
                  <th className="border border-gray-800 p-2 bg-muted text-left">S.No</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left">Material</th>
                  <th className="border border-gray-800 p-2 bg-muted text-center">Quantity</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left">Unit</th>
                  <th className="border border-gray-800 p-2 bg-muted text-left">Serial Numbers</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-800 p-2">1</td>
                  <td className="border border-gray-800 p-2 font-medium">{data.material_name}</td>
                  <td className="border border-gray-800 p-2 text-center font-bold">{data.quantity}</td>
                  <td className="border border-gray-800 p-2">{data.unit || 'pcs'}</td>
                  <td className="border border-gray-800 p-2">
                    {data.serial_numbers && data.serial_numbers.length > 0 ? (
                      <span className="serial-numbers font-mono text-xs">
                        {data.serial_numbers.join(', ')}
                      </span>
                    ) : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Additional Info */}
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <span className="font-semibold">Issued By:</span>
                <span className="ml-2">{data.issued_by || '-'}</span>
              </div>
              {data.from_location && (
                <div>
                  <span className="font-semibold">From Location:</span>
                  <span className="ml-2">{data.from_location}</span>
                </div>
              )}
            </div>

            {/* Remarks */}
            {data.remarks && (
              <div className="mt-4">
                <div className="font-semibold mb-1">Remarks:</div>
                <div className="remarks-box bg-gray-50 p-3 border rounded italic text-sm">
                  {data.remarks}
                </div>
              </div>
            )}

            {/* Signature Section */}
            <div className="signature-section flex justify-between mt-12 pt-5">
              <div className="signature-box text-center w-[45%]">
                <div className="signature-line border-t border-gray-800 mt-12 pt-2">
                  Received By
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Name & Signature)</div>
              </div>
              <div className="signature-box text-center w-[45%]">
                <div className="signature-line border-t border-gray-800 mt-12 pt-2">
                  Authorized By
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Store In-Charge)</div>
              </div>
            </div>

            {/* Footer */}
            <div className="footer text-center mt-8 pt-4 border-t border-dashed border-gray-400 text-xs text-muted-foreground">
              This is a computer-generated document. Please verify all details before acceptance.
              <br />
              © {new Date().getFullYear()} {COMPANY_INFO.name} - All Rights Reserved
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            <X className="h-4 w-4 mr-2" />
            Close
          </Button>
          <Button onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print Challan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
