import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

// Components
import { DemoBanner } from './components/DemoBanner';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ImpactPage } from './pages/admin/ImpactPage';

// Marketplace & Customer
import { MarketplacePage } from './pages/marketplace/MarketplacePage';
import { ProductDetailPage } from './pages/marketplace/ProductDetailPage';
import { CartPage } from './pages/marketplace/CartPage';
import { CheckoutPage } from './pages/marketplace/CheckoutPage';
import { CustomerOrders } from './pages/customer/CustomerOrders';
import { OrderTrackingPage } from './pages/customer/OrderTrackingPage';

// Farmer
import { FarmerDashboard } from './pages/farmer/FarmerDashboard';
import { FarmerProducts } from './pages/farmer/FarmerProducts';
import { AddProductPage } from './pages/farmer/AddProductPage';
import { FarmerOrders } from './pages/farmer/FarmerOrders';
import { FarmerNotifications } from './pages/farmer/FarmerNotifications';
import { FarmerEarnings } from './pages/farmer/FarmerEarnings';

// FPO
import { FPODashboard } from './pages/fpo/FPODashboard';
import { FPOFarmers } from './pages/fpo/FPOFarmers';
import { FPOAggregation } from './pages/fpo/FPOAggregation';
import { FPOCollection } from './pages/fpo/FPOCollection';

// Admin / Logistics
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ShipmentsPage } from './pages/admin/ShipmentsPage';
import { ExportOrdersPage } from './pages/admin/ExportOrdersPage';

export function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <div className="app-container">
            <DemoBanner />
            <Navbar />

            <div className="main-content">
              <Routes>
                {/* Public & General */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/impact" element={<ImpactPage />} />

                {/* Marketplace */}
                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/marketplace/product/:id" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/customer/orders" element={<CustomerOrders />} />
                <Route path="/customer/orders/:id" element={<OrderTrackingPage />} />

                {/* Farmer Module */}
                <Route path="/farmer" element={<FarmerDashboard />} />
                <Route path="/farmer/products" element={<FarmerProducts />} />
                <Route path="/farmer/add-product" element={<AddProductPage />} />
                <Route path="/farmer/orders" element={<FarmerOrders />} />
                <Route path="/farmer/notifications" element={<FarmerNotifications />} />
                <Route path="/farmer/earnings" element={<FarmerEarnings />} />

                {/* FPO Module */}
                <Route path="/fpo" element={<FPODashboard />} />
                <Route path="/fpo/farmers" element={<FPOFarmers />} />
                <Route path="/fpo/aggregation" element={<FPOAggregation />} />
                <Route path="/fpo/collection" element={<FPOCollection />} />
                <Route path="/fpo/logistics" element={<ShipmentsPage />} />

                {/* Logistics & Admin Module */}
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/shipments" element={<ShipmentsPage />} />
                <Route path="/admin/centers" element={<FPOCollection />} />
                <Route path="/admin/export-orders" element={<ExportOrdersPage />} />

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>

            <Footer />
          </div>
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
