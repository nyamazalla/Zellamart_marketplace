import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Injectable({
  providedIn: 'root'
})
export class PdfService {

  constructor() {}

  /**
   * Generate a comprehensive sales report PDF
   * @param salesData - The sales data to include in the report
   * @param period - The time period for the report
   * @param vendorName - The vendor name
   * @returns Promise<Blob> - The generated PDF as a blob
   */
  async generateSalesReport(salesData: any, period: string, vendorName: string = 'Vendor'): Promise<Blob> {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let yPosition = 20;

    // Helper function to add text with proper positioning
    const addText = (text: string, x: number, y: number, options: any = {}) => {
      doc.setFontSize(options.fontSize || 12);
      doc.setTextColor(options.color || '#000000');
      doc.text(text, x, y);
    };

    // Helper function to add line
    const addLine = (x1: number, y1: number, x2: number, y2: number) => {
      doc.setDrawColor(200, 200, 200);
      doc.line(x1, y1, x2, y2);
    };

    // Header
    addText('ZELLAMART', 20, yPosition, { fontSize: 24, color: '#2c3e50' });
    addText('Sales Analytics Report', 20, yPosition + 10, { fontSize: 16, color: '#7f8c8d' });
    
    // Report details
    yPosition += 30;
    addText(`Vendor: ${vendorName}`, 20, yPosition);
    addText(`Period: ${this.formatPeriod(period)}`, 20, yPosition + 8);
    addText(`Generated: ${new Date().toLocaleDateString()}`, 20, yPosition + 16);
    
    // Add line separator
    yPosition += 25;
    addLine(20, yPosition, pageWidth - 20, yPosition);
    yPosition += 15;

    // Summary metrics
    addText('SUMMARY METRICS', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
    yPosition += 10;

    const metrics = [
      ['Total Orders', salesData.totalOrders || 0],
      ['Total Revenue', this.formatCurrency(salesData.totalRevenue || 0)],
      ['Average Order Value', this.formatCurrency(salesData.averageOrderValue || 0)],
      ['Completed Orders', salesData.completedOrders || 0],
      ['Pending Orders', salesData.pendingOrders || 0],
      ['Cancelled Orders', salesData.cancelledOrders || 0],
      ['Total Items Sold', salesData.totalItemsSold || 0]
    ];

    // Create metrics table
    autoTable(doc, {
      startY: yPosition,
      head: [['Metric', 'Value']],
      body: metrics,
      theme: 'grid',
      headStyles: { fillColor: '#3498db', textColor: '#ffffff' },
      styles: { fontSize: 10 },
      columnStyles: { 0: { cellWidth: 80 }, 1: { cellWidth: 60 } }
    });

    yPosition = (doc as any).lastAutoTable.finalY + 15;

    // Check if we need a new page
    if (yPosition > pageHeight - 100) {
      doc.addPage();
      yPosition = 20;
    }

    // Top Products
    if (salesData.topProducts && salesData.topProducts.length > 0) {
      addText('TOP PRODUCTS', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
      yPosition += 10;

      const topProductsData = salesData.topProducts.map((product: any, index: number) => [
        index + 1,
        product.name || 'Unknown Product',
        product.count || product.quantity || 0,
        this.formatCurrency(product.revenue || product.sales || 0)
      ]);

      autoTable(doc, {
        startY: yPosition,
        head: [['#', 'Product Name', 'Quantity Sold', 'Revenue']],
        body: topProductsData,
        theme: 'grid',
        headStyles: { fillColor: '#e74c3c', textColor: '#ffffff' },
        styles: { fontSize: 9 },
        columnStyles: { 0: { cellWidth: 15 }, 1: { cellWidth: 80 }, 2: { cellWidth: 30 }, 3: { cellWidth: 40 } }
      });

      yPosition = (doc as any).lastAutoTable.finalY + 15;
    }

    // Check if we need a new page
    if (yPosition > pageHeight - 100) {
      doc.addPage();
      yPosition = 20;
    }

    // Sales by Status
    if (salesData.salesByStatus && Object.keys(salesData.salesByStatus).length > 0) {
      addText('ORDERS BY STATUS', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
      yPosition += 10;

      const statusData = Object.entries(salesData.salesByStatus).map(([status, count]) => [
        this.formatStatus(status),
        count as number
      ]);

      autoTable(doc, {
        startY: yPosition,
        head: [['Status', 'Count']],
        body: statusData,
        theme: 'grid',
        headStyles: { fillColor: '#f39c12', textColor: '#ffffff' },
        styles: { fontSize: 10 },
        columnStyles: { 0: { cellWidth: 80 }, 1: { cellWidth: 60 } }
      });

      yPosition = (doc as any).lastAutoTable.finalY + 15;
    }

    // Check if we need a new page
    if (yPosition > pageHeight - 100) {
      doc.addPage();
      yPosition = 20;
    }

    // Daily Sales Chart (as table)
    if (salesData.salesByDay && Object.keys(salesData.salesByDay).length > 0) {
      addText('DAILY SALES BREAKDOWN', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
      yPosition += 10;

      const dailyData = Object.entries(salesData.salesByDay)
        .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
        .map(([date, count]) => [
          new Date(date).toLocaleDateString(),
          count as number,
          this.formatCurrency((salesData.revenueByDay && salesData.revenueByDay[date]) || 0)
        ]);

      autoTable(doc, {
        startY: yPosition,
        head: [['Date', 'Orders', 'Revenue']],
        body: dailyData,
        theme: 'grid',
        headStyles: { fillColor: '#27ae60', textColor: '#ffffff' },
        styles: { fontSize: 9 },
        columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 30 }, 2: { cellWidth: 50 } }
      });

      yPosition = (doc as any).lastAutoTable.finalY + 15;
    }

    // Footer
    const footerY = pageHeight - 20;
    addText('Generated by ZellaMart Analytics System', 20, footerY, { fontSize: 8, color: '#95a5a6' });
    addText(`Page ${doc.getCurrentPageInfo().pageNumber}`, pageWidth - 40, footerY, { fontSize: 8, color: '#95a5a6' });

    // Convert to blob
    return doc.output('blob');
  }

  /**
   * Generate a simple order summary PDF
   * @param orderData - The order data
   * @returns Promise<Blob> - The generated PDF as a blob
   */
  async generateOrderSummary(orderData: any): Promise<Blob> {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPosition = 20;

    // Helper function to add text
    const addText = (text: string, x: number, y: number, options: any = {}) => {
      doc.setFontSize(options.fontSize || 12);
      doc.setTextColor(options.color || '#000000');
      doc.text(text, x, y);
    };

    // Header
    addText('ZELLAMART', 20, yPosition, { fontSize: 20, color: '#2c3e50' });
    addText('Order Summary', 20, yPosition + 10, { fontSize: 14, color: '#7f8c8d' });
    
    yPosition += 30;

    // Order details
    addText(`Order Number: ${orderData.orderNumber || orderData.id}`, 20, yPosition);
    addText(`Date: ${new Date(orderData.createdAt?.toDate?.() || orderData.createdAt).toLocaleDateString()}`, 20, yPosition + 10);
    addText(`Status: ${this.formatStatus(orderData.status)}`, 20, yPosition + 20);
    addText(`Payment: ${this.formatStatus(orderData.paymentStatus)}`, 20, yPosition + 30);

    yPosition += 50;

    // Order items
    if (orderData.items && orderData.items.length > 0) {
      addText('ORDER ITEMS', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
      yPosition += 10;

      const itemsData = orderData.items.map((item: any) => [
        item.productName || 'Unknown Product',
        item.quantity || 0,
        this.formatCurrency(item.price || 0),
        this.formatCurrency(item.total || 0)
      ]);

      autoTable(doc, {
        startY: yPosition,
        head: [['Product', 'Qty', 'Price', 'Total']],
        body: itemsData,
        theme: 'grid',
        headStyles: { fillColor: '#3498db', textColor: '#ffffff' },
        styles: { fontSize: 10 }
      });

      yPosition = (doc as any).lastAutoTable.finalY + 15;
    }

    // Order totals
    addText('ORDER TOTALS', 20, yPosition, { fontSize: 14, color: '#2c3e50' });
    yPosition += 10;

    const totalsData = [
      ['Subtotal', this.formatCurrency(orderData.subtotal || 0)],
      ['Shipping', this.formatCurrency(orderData.shippingCost || 0)],
      ['Tax', this.formatCurrency(orderData.tax || 0)],
      ['Discount', `-${this.formatCurrency(orderData.discount || 0)}`],
      ['TOTAL', this.formatCurrency(orderData.total || 0)]
    ];

    autoTable(doc, {
      startY: yPosition,
      body: totalsData,
      theme: 'grid',
      styles: { fontSize: 10 },
      columnStyles: { 0: { cellWidth: 80 }, 1: { cellWidth: 60 } }
    });

    return doc.output('blob');
  }

  /**
   * Download a PDF blob as a file
   * @param blob - The PDF blob
   * @param filename - The filename for the download
   */
  downloadPdf(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Helper methods
  private formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private formatPeriod(period: string): string {
    const periodMap: { [key: string]: string } = {
      'today': 'Today',
      'yesterday': 'Yesterday',
      'week': 'Last 7 Days',
      'month': 'This Month',
      'year': 'This Year'
    };
    return periodMap[period] || period;
  }

  private formatStatus(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
  }
}
