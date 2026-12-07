import Careers from './pages/Careers';
import WholesalePage from './pages/WholesalePage';
import WholesaleApplyPage from './pages/WholesaleApplyPage';
import WholesaleLoginPage from './pages/WholesaleLoginPage';
import WholesaleCatalogPage from './pages/WholesaleCatalogPage';
import AdminWholesalePage from './pages/AdminWholesalePage';
import AdminQuoteRequests from './pages/AdminQuoteRequests';
import AdminAddons from './pages/AdminAddons';
import AdminEvents from './pages/AdminEvents';
import AdminStaff from './pages/AdminStaff';
import AdminShifts from './pages/AdminShifts';
import AdminTestimonials from './pages/AdminTestimonials';
import AdminVCards from './pages/AdminVCards';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import AdminBookings from "./pages/AdminBookings";
import AdminPhotos from "./pages/AdminPhotos";
import AdminDesignImages from "./pages/AdminDesignImages";
import AdminCustomGallery from "./pages/AdminCustomGallery";
import DesignPage from "./pages/DesignPage";
import SavedDesignPage from "./pages/SavedDesignPage";
 
const queryClient = new QueryClient();
 
const App = () => (
  <ThemeProvider defaultTheme="light">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/design" element={<DesignPage />} />
            <Route path="/design/saved/:id" element={<SavedDesignPage />} />
            <Route path="/maddhattery-admin" element={<AdminCustomGallery />} />
            <Route path="/maddhattery-admin/bookings" element={<AdminBookings />} />
            <Route path="/maddhattery-admin/photos" element={<AdminPhotos />} />
            <Route path="/maddhattery-admin/design" element={<AdminDesignImages />} />
            <Route path="/maddhattery-admin/wholesale" element={<AdminWholesalePage />} />
            <Route path="/wholesale" element={<WholesalePage />} />
            <Route path="/wholesale/apply" element={<WholesaleApplyPage />} />
            <Route path="/wholesale/login" element={<WholesaleLoginPage />} />
            <Route path="/wholesale/catalog" element={<WholesaleCatalogPage />} />
            <Route path="/maddhattery-admin/quotes" element={<AdminQuoteRequests />} />
            <Route path="/maddhattery-admin/addons" element={<AdminAddons />} />
            <Route path="/maddhattery-admin/events" element={<AdminEvents />} />
            <Route path="/maddhattery-admin/staff" element={<AdminStaff />} />
            <Route path="/maddhattery-admin/shifts" element={<AdminShifts />} />
            <Route path="/maddhattery-admin/testimonials" element={<AdminTestimonials />} />
            <Route path="/maddhattery-admin/vcards" element={<AdminVCards />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);
 
export default App;
