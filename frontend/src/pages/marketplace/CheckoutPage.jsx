import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { createOrderApi } from '../../api/endpoints';
import {
  ShieldCheck,
  MapPin,
  CreditCard,
  CheckCircle2,
  Lock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export const CheckoutPage = () => {
  const { cart, totalFarmerAmount, totalCharges, totalAmount, clearCart } = useCart();
  const { user, isAuthenticated, loginAsDemo } = useAuth();
  const navigate = useNavigate();

  const [deliveryAddress, setDeliveryAddress] = useState({
    label: 'Main Store',
    addressLine1: 'No. 42, Anna Salai, T. Nagar',
    addressLine2: 'Near Panagal Park',
    city: 'Chennai',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600017',
  });

  const [notes, setNotes] = useState('Standard crate packaging for fresh produce.');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAddressChange = (e) => {
    setDeliveryAddress({ ...deliveryAddress, [e.target.name]: e.target.value });
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');

    // If not authenticated, automatically log in as demo buyer
    let currentUser = user;
    if (!isAuthenticated || user?.role !== 'BUYER') {
      try {
        currentUser = await loginAsDemo('BUYER');
      } catch (err) {
        setError('Please log in as a Buyer to complete order');
        return;
      }
    }

    try {
      setLoading(true);

      const itemsPayload = cart.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      }));

      const res = await createOrderApi({
        items: itemsPayload,
        deliveryAddress,
        notes,
      });

      if (res?.data?.id) {
        clearCart();
        navigate(`/customer/orders/${res.data.id}`);
      } else {
        throw new Error('Order creation did not return order ID');
      }
    } catch (err) {
      console.error('Order placement failed:', err);
      setError(err.message || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
        <h2>Your Cart is Empty</h2>
        <Link to="/marketplace" className="btn btn-primary" style={{ marginTop: '1rem' }}>
          Browse Farm Produce
        </Link>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '90vh', padding: '2.5rem 0 4rem 0' }}>
      <div className="container" style={{ maxWidth: '1000px' }}>
        <h1 style={{ fontSize: '1.85rem', color: 'var(--slate-900)', marginBottom: '1.5rem' }}>
          Secure Direct Checkout
        </h1>

        {error && (
          <div
            style={{
              background: '#fee2e2',
              color: '#991b1b',
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              marginBottom: '1.5rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handlePlaceOrder}>
          <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start', gap: '2rem' }}>
            {/* Left: Delivery Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Delivery Address Card */}
              <div className="card" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <MapPin size={20} color="var(--primary-600)" />
                  <h3 style={{ fontSize: '1.15rem', color: 'var(--slate-900)' }}>
                    Destination Delivery Address
                  </h3>
                </div>

                <div className="input-group">
                  <label className="input-label">Address Line 1</label>
                  <input
                    type="text"
                    name="addressLine1"
                    required
                    value={deliveryAddress.addressLine1}
                    onChange={handleAddressChange}
                    className="input-field"
                  />
                </div>

                <div className="grid-2">
                  <div className="input-group">
                    <label className="input-label">City / Town</label>
                    <input
                      type="text"
                      name="city"
                      required
                      value={deliveryAddress.city}
                      onChange={handleAddressChange}
                      className="input-field"
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">District</label>
                    <input
                      type="text"
                      name="district"
                      required
                      value={deliveryAddress.district}
                      onChange={handleAddressChange}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="input-group">
                    <label className="input-label">State</label>
                    <input
                      type="text"
                      name="state"
                      required
                      value={deliveryAddress.state}
                      onChange={handleAddressChange}
                      className="input-field"
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">PIN Code</label>
                    <input
                      type="text"
                      name="pincode"
                      required
                      value={deliveryAddress.pincode}
                      onChange={handleAddressChange}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Order / Handling Notes (Optional)</label>
                  <textarea
                    rows="2"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="textarea-field"
                  />
                </div>
              </div>

              {/* Payment Method Card (Development & Production Mode) */}
              <div className="card" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                  <CreditCard size={20} color="var(--primary-600)" />
                  <h3 style={{ fontSize: '1.15rem', color: 'var(--slate-900)' }}>
                    Payment Mode
                  </h3>
                </div>

                <div
                  style={{
                    background: 'var(--primary-50)',
                    border: '1.5px solid var(--primary-300)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--primary-900)', fontSize: '0.95rem' }}>
                      FarmDirect Verified Escrow Gateway
                    </strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                      Supports UPI, NetBanking, Razorpay & Mock Dev Settlement
                    </div>
                  </div>
                  <span className="badge badge-green">Instant Settlement</span>
                </div>
              </div>
            </div>

            {/* Right: Review & Confirmation */}
            <div className="card" style={{ padding: '1.75rem', position: 'sticky', top: '120px' }}>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--slate-900)', marginBottom: '1rem' }}>
                Order Summary
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {cart.map(({ product, quantity }) => (
                  <div key={product.id} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--slate-700)' }}>
                    <span>{product.name} ({quantity} {product.unit})</span>
                    <strong>₹{((product.priceBreakdown?.customerPrice || product.farmerPrice + 9) * quantity).toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: '1px solid var(--slate-200)', paddingTop: '0.75rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                  <span style={{ color: '#166534', fontWeight: 700 }}>Direct to Farmer:</span>
                  <strong style={{ color: '#166534' }}>₹{totalFarmerAmount.toLocaleString('en-IN')}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 800, marginTop: '0.75rem', borderTop: '2px solid var(--slate-900)', paddingTop: '0.5rem' }}>
                  <span>Total to Pay:</span>
                  <span style={{ color: 'var(--primary-700)' }}>₹{totalAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
              >
                {loading ? 'Processing Order...' : (
                  <>
                    <Lock size={16} /> Place Order (₹{totalAmount.toLocaleString('en-IN')})
                  </>
                )}
              </button>

              <div style={{ fontSize: '0.75rem', color: 'var(--slate-500)', textAlign: 'center', marginTop: '0.75rem' }}>
                Placing order immediately triggers SMS & Voice IVR alerts to farmers.
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
