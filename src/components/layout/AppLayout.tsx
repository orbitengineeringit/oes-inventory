import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import Footer from './Footer';

/**
 * Persistent layout that stays mounted during navigation.
 * The Sidebar (including logo) won't remount when switching routes.
 */
export const AppLayout = () => {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col w-full">
        <main className="flex-1 overflow-auto">
          {/* Add top padding on mobile for the hamburger menu */}
          <div className="container max-w-7xl mx-auto py-4 px-3 pt-16 md:pt-6 md:px-6 md:py-8">
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
};
