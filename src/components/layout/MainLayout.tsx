import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';

interface MainLayoutProps {
  children: ReactNode;
}

export const MainLayout = ({ children }: MainLayoutProps) => {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-auto w-full">
        {/* Add top padding on mobile for the hamburger menu */}
        <div className="container max-w-7xl mx-auto py-4 px-3 pt-16 md:pt-6 md:px-6 md:py-8">
          {children}
        </div>
      </main>
    </div>
  );
};
