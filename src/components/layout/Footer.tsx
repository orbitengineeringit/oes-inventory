const Footer = () => {
  return (
    <footer className="border-t border-border bg-card py-4 px-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} Orbit Engineering Solutions. All rights reserved.</p>
        <p className="text-xs">Inventory Management System</p>
      </div>
    </footer>
  );
};

export default Footer;
