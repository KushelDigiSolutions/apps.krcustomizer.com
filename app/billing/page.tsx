"use client";
import {
  Badge,
  Box,
  Button,
  Flex,
  H1,
  Input,
  Message,
  Modal,
  Panel,
  Table,
  Text,
  Textarea,
} from '@bigcommerce/big-design';
import { useEffect, useRef, useState } from 'react';
import UpgradeRequestModal from '../components/billing/UpgradeRequestModal';
import Header from '../components/header';
import Loading from '../components/loading';
import { useShop } from '../contexts/ShopContext';
import { authenticatedFetch } from '@/lib/clientAuth';
import styles from './billing.module.css';

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://backend.krcustomizer.com'
    : 'http://localhost:5000');
const DEMO_CALENDLY_URL = 'https://cal.com/sales-teams-edszt2/30min';

function calcPercent(used: number, max: number | null | undefined) {
  if (!max || max <= 0) return 0;
  return Math.min(100, Math.round((used / max) * 100));
}

function formatTimelineTime(val: string) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && (window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function BillingPage() {
  const { shop, isLoading: shopLoading } = useShop();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  // const [paymentRef, setPaymentRef] = useState('');
  // const [submittingPayment, setSubmittingPayment] = useState(false);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  // const [showManualRef, setShowManualRef] = useState(false);
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [submittingRevision, setSubmittingRevision] = useState(false);
  const [showNewInquiryForm, setShowNewInquiryForm] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);
  const [invoicePreview, setInvoicePreview] = useState<{
    open: boolean;
    loading: boolean;
    html: string;
    title: string;
  }>({ open: false, loading: false, html: '', title: 'Invoice Preview' });
  const invoiceIframeRef = useRef<HTMLIFrameElement | null>(null);

  const openInvoicePreview = async (invoiceId: number | string, label?: string) => {
    if (!shop) return;
    setInvoicePreview({
      open: true,
      loading: true,
      html: '',
      title: label ? `Invoice ${label}` : 'Quote / Invoice Preview',
    });
    try {
      const res = await authenticatedFetch(
        `/api/billing/invoice/${invoiceId}/pdf?shop=${encodeURIComponent(shop)}`
      );
      if (!res.ok) throw new Error('Failed to load invoice preview');
      const html = await res.text();
      setInvoicePreview((prev) => ({ ...prev, loading: false, html }));
    } catch {
      setInvoicePreview({ open: false, loading: false, html: '', title: 'Invoice Preview' });
      setMessage({ type: 'error', text: 'Failed to load invoice preview.' });
    }
  };

  const [inquiry, setInquiry] = useState({
    requested_2d: true,
    requested_3d: false,
    approx_products: '',
    approx_variants: '',
    notes: '',
  });

  const fetchBilling = async () => {
    if (!shop) return;
    setLoading(true);
    try {
      const statusRes = await authenticatedFetch(`/api/billing/status?shop=${encodeURIComponent(shop)}`);
      const statusJson = await statusRes.json();
      setData(statusJson);
    } catch {
      setMessage({ type: 'error', text: 'Failed to load billing information.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBilling();
  }, [shop]);

  const handleStartTrial = async () => {
    if (!shop) return;
    setStartingTrial(true);
    setMessage(null);
    try {
      const res = await authenticatedFetch('/api/billing/start-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop }),
      });
      const json = await res.json();
      if (json?.status) {
        setMessage({ type: 'success', text: json.message || 'Free trial activated!' });
        fetchBilling();
      } else {
        setMessage({ type: 'error', text: json?.message || 'Failed to start trial.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to start trial.' });
    } finally {
      setStartingTrial(false);
    }
  };

  const handleInquirySubmit = async () => {
    if (!shop) return;
    if (!inquiry.approx_products || Number(inquiry.approx_products) <= 0) {
      setMessage({ type: 'error', text: 'Please enter Approx. Products.' });
      return;
    }
    const res = await authenticatedFetch('/api/billing/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...inquiry, shop }),
    });
    const json = await res.json();
    if (json?.status) {
      setMessage({ type: 'success', text: json.message });
      setInquiry({
        requested_2d: true,
        requested_3d: false,
        approx_products: '',
        approx_variants: '',
        notes: '',
      });
      setShowNewInquiryForm(false);
      fetchBilling();
    } else {
      setMessage({ type: 'error', text: json?.message || 'Failed to submit inquiry.' });
    }
  };

  /* const handleSubmitPayment = async () => {
    if (!shop) return;
    setSubmittingPayment(true);
    try {
      const res = await authenticatedFetch('/api/billing/submit-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop,
          invoice_id: pendingInvoice?.id,
          bank_ref_id: paymentRef,
          payment_method: 'manual',
        }),
      });
      const json = await res.json();
      if (json?.status) {
        setMessage({ type: 'success', text: json.message });
        setPaymentRef('');
        fetchBilling();
      } else {
        setMessage({ type: 'error', text: json?.message || 'Failed to submit payment confirmation.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to submit payment confirmation.' });
    } finally {
      setSubmittingPayment(false);
    }
  }; */

  const handleRazorpayPay = async (targetInvoiceId?: number) => {
    if (!shop) return;
    setPayingRazorpay(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setMessage({ type: 'error', text: 'Failed to load Razorpay Checkout SDK.' });
        return;
      }
      const res = await authenticatedFetch('/api/billing/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop, invoice_id: targetInvoiceId || pendingInvoice?.id }),
      });
      const order = await res.json();
      if (!order?.status) {
        setMessage({ type: 'error', text: order?.message || 'Failed to initiate Razorpay payment.' });
        return;
      }
      if (order.autoActivated) {
        setMessage({ type: 'success', text: order.message });
        fetchBilling();
        return;
      }

      const rzpOptions: any = {
        key: order.key_id,
        name: 'KR Customizer',
        description: order.description || 'Custom Plan Subscription',
        handler: async (response: any) => {
          const verifyRes = await authenticatedFetch('/api/billing/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shop,
              invoice_id: order.invoice_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          const verifyJson = await verifyRes.json();
          if (verifyJson?.status) {
            setMessage({ type: 'success', text: verifyJson.message });
            fetchBilling();
          } else {
            setMessage({ type: 'error', text: verifyJson?.message || 'Payment verification failed.' });
          }
        },
        theme: { color: '#4f46e5' },
      };

      if (order.mode === 'subscription' && order.subscription_id) {
        rzpOptions.subscription_id = order.subscription_id;
      } else {
        rzpOptions.amount = order.amount;
        rzpOptions.currency = order.currency;
        rzpOptions.order_id = order.order_id;
      }

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.on('payment.failed', (resp: any) => {
        setMessage({ type: 'error', text: resp?.error?.description || 'Razorpay payment failed.' });
      });
      rzp.open();
    } catch {
      setMessage({ type: 'error', text: 'Failed to start Razorpay payment.' });
    } finally {
      setPayingRazorpay(false);
    }
  };

  const handleRevisionSubmit = async () => {
    if (!shop) return;
    if (!revisionNotes.trim()) {
      setMessage({ type: 'error', text: 'Please describe what changes you need in the quote.' });
      return;
    }
    setSubmittingRevision(true);
    try {
      const res = await authenticatedFetch('/api/billing/quote-revision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop, notes: revisionNotes }),
      });
      const json = await res.json();
      if (json?.status) {
        setMessage({ type: 'success', text: json.message });
        setRevisionNotes('');
        setShowRevisionBox(false);
        fetchBilling();
      } else {
        setMessage({ type: 'error', text: json?.message || 'Failed to request quote changes.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to request quote changes.' });
    } finally {
      setSubmittingRevision(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!shop) return;
    setCancelling(true);
    try {
      const res = await authenticatedFetch('/api/billing/cancel-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop }),
      });
      const json = await res.json();
      if (json?.status) {
        setMessage({ type: 'success', text: json.message });
        setShowCancelModal(false);
        fetchBilling();
      } else {
        setMessage({ type: 'error', text: json?.message || 'Failed to request cancellation.' });
      }
    } finally {
      setCancelling(false);
    }
  };

  const plan = data?.plan;
  const planStatus = data?.planStatus || 'pending_quote';
  const pendingInvoice = (data?.invoices || []).find((i: any) => i.status !== 'paid');

  if (loading) {
    return (
      <Panel>
        <Text>Loading Plans &amp; Billing...</Text>
      </Panel>
    );
  }

  return (
    <Box>
      <Header isActiveMenu="billing" />
      {message && (
        <Box marginBottom="medium">
          <Message
            type={message.type}
            messages={[{ text: message.text }]}
            onClose={() => setMessage(null)}
          />
        </Box>
      )}

      {planStatus === 'trial_expired' && (
        <Box marginBottom="medium">
          <Message
            type="error"
            header="Your Free Trial Has Ended"
            messages={[
              {
                text: 'Product additions and storefront customization are paused until you activate a plan. Submit a custom quote request below or contact our team.',
              },
            ]}
          />
        </Box>
      )}

      {planStatus === 'trialing' && (
        <Box marginBottom="medium">
          <Message
            type="info"
            header={`Free Trial Active — ${data?.trialDaysRemaining ?? 0} Day(s) Remaining`}
            messages={[
              {
                text: `All features (2D, 3D & AI Editor) are unlocked during your trial (Max Products: ${plan?.max_products ?? 'Unlimited'}). Request a custom plan below before your trial ends.`,
              },
            ]}
          />
        </Box>
      )}

      {['pending_quote', 'pending_payment', 'quote_sent', 'trial_expired', 'trialing'].includes(planStatus) && (
        <>
          <div className={styles.heroBanner}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: '#F8FAFC',
                  border: '1px solid #E5E7EB',
                  color: '#111827',
                  flexShrink: 0,
                }}
                aria-hidden="true"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                  <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                  <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
                  <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
                </svg>
              </span>
              <div>
                <h2 className={styles.heroTitle}>
                  {planStatus === 'pending_quote' && !data?.latestInquiry
                    ? 'Your Customization Journey Starts Here'
                    : 'Tailored 2D & 3D Product Customization for Your Store'}
                </h2>
                <p className={styles.heroSubtitle}>
                  {planStatus === 'pending_quote' && !data?.latestInquiry
                    ? 'Share your customization requirements for a tailored quote or schedule a free live demo with our team.'
                    : 'Share your catalog scope to receive a bespoke implementation quote, or schedule a 30-minute live walkthrough with our solutions team.'}
                </p>
              </div>
            </div>
            <Flex flexGap="0.75rem" flexWrap="wrap">
              {planStatus === 'pending_quote' &&
                data?.trialConfig?.enable_trial_system &&
                !plan?.trial_ends_at &&
                (plan?.trial_requested ? (
                  <Button variant="secondary" disabled>
                    Trial Requested (Pending Approval)
                  </Button>
                ) : (
                  <Button variant="secondary" isLoading={startingTrial} onClick={handleStartTrial}>
                    {data?.trialConfig?.auto_approve_trial
                      ? `Start ${data?.trialConfig?.default_trial_days || 7}-Day Free Trial (All Features)`
                      : 'Request Free Trial'}
                  </Button>
                ))}
              <Button onClick={() => window.open(DEMO_CALENDLY_URL, '_blank', 'noopener,noreferrer')}>
                Schedule a Live Demo
              </Button>
            </Flex>
          </div>

          {(planStatus === 'quote_sent' || planStatus === 'pending_payment') && plan && (
            <div className={styles.quoteCard}>
              <div className={styles.quoteCardHeader}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 600 }}>
                    {planStatus === 'quote_sent'
                      ? 'Your Custom Plan Quote is Ready'
                      : `Selected Plan: ${plan.plan_name}`}
                  </div>
                  <div style={{ fontSize: '12.5px', opacity: 0.9 }}>
                    Review your plan scope &amp; complete payment to activate immediately
                  </div>
                </div>
                <span className={styles.quoteStatusPill}>
                  {planStatus === 'quote_sent' ? 'Quote Ready' : 'Awaiting Payment'}
                </span>
              </div>

              <div className={styles.quoteCardBody}>
                <div>
                  <h3 className={styles.quoteTitle}>{plan?.plan_name}</h3>
                  <div className={styles.chipRow}>
                    {plan?.has_ai_editor ? (
                      <span className={styles.infoChip}>2D + AI Editor ✓</span>
                    ) : plan?.has_2d ? (
                      <span className={styles.infoChip}>2D Customizer ✓</span>
                    ) : null}
                    {plan?.has_3d ? <span className={styles.infoChip}>3D Configurator ✓</span> : null}
                    <span className={styles.infoChip}>
                      Max Products: {plan?.max_products ?? 'Unlimited'}
                    </span>
                    <span className={styles.infoChip}>
                      Max Variants: {plan?.max_variants ?? 'Unlimited'}
                    </span>
                    {/* <span className={styles.infoChip}>
                      Sub-Admins: {plan?.max_sub_admins ?? 'Unlimited'}
                    </span> */}
                  </div>

                  <div className={styles.breakdownBox}>
                    <div className={styles.breakdownRow}>
                      <span>Implementation &amp; Onboarding Fee (One-time)</span>
                      <strong>
                        {plan?.currency} {Number(plan?.implementation_fee || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className={styles.breakdownRow}>
                      <span>
                        Variant Image Design Fee (
                        {plan?.image_creation_mode === 'kds_created' ? 'KDS Created' : 'Client Provided'})
                      </span>
                      <strong>
                        {plan?.currency} {Number(plan?.variant_design_fee || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className={styles.breakdownRow}>
                      <span>Total One-Time Setup</span>
                      <strong>
                        {plan?.currency} {Number(plan?.setup_fee || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className={styles.breakdownRow}>
                      <span>
                        Recurring Subscription ({plan?.billing_cycle}
                        {Number(plan?.min_commitment_months || 0) > 1
                          ? ` × ${Number(plan.min_commitment_months)} mo commitment`
                          : ''}
                        )
                      </span>
                      <strong>
                        {plan?.currency}{' '}
                        {(
                          Number(plan?.recurring_price || 0) *
                          Math.max(1, Number(plan?.min_commitment_months || 0))
                        ).toFixed(2)}
                      </strong>
                    </div>
                    <div
                      className={styles.breakdownRow}
                      style={{ borderTop: '1px solid #cbd5e1', paddingTop: '8px', marginTop: '2px', color: '#1e1b4b' }}
                    >
                      <strong>Total Payable Now</strong>
                      <strong>
                        {pendingInvoice?.currency || plan?.currency}{' '}
                        {Number(
                          pendingInvoice?.amount ??
                            (Number(plan?.setup_fee || 0) +
                              (Number(plan?.trial_days || 0) > 0
                                ? 0
                                : Number(plan?.recurring_price || 0) *
                                  Math.max(1, Number(plan?.min_commitment_months || 0))))
                        ).toFixed(2)}
                      </strong>
                    </div>
                    <div className={styles.breakdownRow} style={{ fontSize: '12px', color: '#64748b' }}>
                      <span>Terms</span>
                      <span>
                        {plan?.min_commitment_months ? `${plan.min_commitment_months} mo min commitment · ` : ''}
                        {plan?.cancellation_notice_days || 30}d cancel notice · {plan?.grace_days || 7}d grace
                      </span>
                    </div>
                    {plan?.contract_notes ? (
                      <div style={{ fontSize: '12.5px', color: '#475569', borderTop: '1px solid #e2e8f0', paddingTop: '8px', marginTop: '4px' }}>
                        <strong>Scope Notes:</strong> {plan.contract_notes}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className={styles.payBox}>
                  <div>
                    <div className={styles.payAmountLabel}>Total Payable Now</div>
                    <div className={styles.payAmountValue}>
                      {pendingInvoice?.currency || plan?.currency}{' '}
                      {Number(
                        pendingInvoice?.amount ??
                          (Number(plan?.setup_fee || 0) +
                            (Number(plan?.trial_days || 0) > 0
                              ? 0
                              : Number(plan?.recurring_price || 0) *
                                Math.max(1, Number(plan?.min_commitment_months || 0))))
                      ).toFixed(2)}
                    </div>
                    {pendingInvoice?.invoice_number && (
                      <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                        Invoice #{pendingInvoice.invoice_number}
                      </div>
                    )}
                  </div>

                  {pendingInvoice?.bank_ref_id ? (
                    <Message
                      type="success"
                      header="Payment Confirmation Submitted"
                      messages={[
                        {
                          text: `Reference: ${pendingInvoice.bank_ref_id}. Verifying & activating shortly.`,
                        },
                      ]}
                    />
                  ) : null}

                  <Flex flexDirection="column" flexGap="0.5rem">
                    {pendingInvoice && (
                      <Button isLoading={payingRazorpay} onClick={() => handleRazorpayPay(pendingInvoice.id)}>
                        Pay Now with Razorpay
                      </Button>
                    )}
                    {pendingInvoice && (
                      <Button
                        variant="subtle"
                        onClick={() =>
                          openInvoicePreview(pendingInvoice.id, pendingInvoice.invoice_number)
                        }
                      >
                        Download Quote / Invoice (PDF)
                      </Button>
                    )}
                    {planStatus === 'quote_sent' && (
                      <Button
                        variant="secondary"
                        onClick={() => setShowRevisionBox((v) => !v)}
                      >
                        {showRevisionBox ? 'Hide Revision Form' : 'Request Changes to Quote'}
                      </Button>
                    )}
                  </Flex>

                  {planStatus === 'quote_sent' && showRevisionBox && (
                    <Box marginTop="small">
                      <Flex flexDirection="column" flexGap="0.5rem">
                        <Textarea
                          label="What would you like to change?"
                          placeholder="e.g. Need 3D module, 15 products limit, or revised setup fee"
                          required
                          value={revisionNotes}
                          onChange={(e) => setRevisionNotes(e.target.value)}
                        />
                        <Flex flexGap="0.5rem" flexWrap="wrap">
                          <Button isLoading={submittingRevision} onClick={handleRevisionSubmit}>
                            Submit Change Request
                          </Button>
                          <Button
                            variant="subtle"
                            onClick={() => window.open(DEMO_CALENDLY_URL, '_blank', 'noopener,noreferrer')}
                          >
                            Book Call to Discuss
                          </Button>
                        </Flex>
                      </Flex>
                    </Box>
                  )}

                  {/* {!pendingInvoice?.bank_ref_id && (
                    <div>
                      <button
                        type="button"
                        className={styles.manualToggleLink}
                        onClick={() => setShowManualRef((v) => !v)}
                      >
                        {showManualRef ? 'Hide bank transfer reference' : 'Paid via Bank Transfer / UPI? Submit Reference'}
                      </button>
                      {showManualRef && (
                        <Box marginTop="small">
                          <Flex flexDirection="column" flexGap="0.5rem">
                            <Input
                              placeholder="Enter UTR / Bank Ref ID"
                              value={paymentRef}
                              onChange={(e) => setPaymentRef(e.target.value)}
                            />
                            <Button
                              variant="secondary"
                              isLoading={submittingPayment}
                              onClick={handleSubmitPayment}
                            >
                              Submit Reference for Approval
                            </Button>
                          </Flex>
                        </Box>
                      )}
                    </div>
                  )} */}
                </div>
              </div>
            </div>
          )}

          {/* SaaS Plans — Instant Selection (commented out for custom-plan-only focus)
          {saasPlans.length > 0 && (
            <Panel header="SaaS Plans — Instant Selection">
              <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" marginBottom="medium">
                <Text>Pick the tier that matches your catalog and 2D / 3D / AI customization needs.</Text>
                <div className={styles.cycleToggleWrap}>
                  <button
                    type="button"
                    className={`${styles.cycleBtn} ${billingCycle === 'monthly' ? styles.cycleBtnActive : ''}`}
                    onClick={() => setBillingCycle('monthly')}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    className={`${styles.cycleBtn} ${billingCycle === 'yearly' ? styles.cycleBtnActive : ''}`}
                    onClick={() => setBillingCycle('yearly')}
                  >
                    Yearly (Save ~17%)
                  </button>
                </div>
              </Flex>

              <div className={styles.plansGrid}>
                {saasPlans.map((tier) => {
                  const price =
                    billingCycle === 'yearly' ? Number(tier.yearly_price || 0) : Number(tier.monthly_price || 0);
                  const isCurrentSelected =
                    planStatus === 'pending_payment' && Number(plan?.saas_plan_id) === Number(tier.id);
                  return (
                    <div
                      key={tier.id}
                      className={`${styles.planCard} ${tier.is_popular ? styles.planCardPopular : ''}`}
                    >
                      {tier.is_popular ? <span className={styles.popularTag}>Most Popular</span> : null}
                      <div>
                        <h3 className={styles.planName}>{tier.name}</h3>
                        <p className={styles.planTagline}>{tier.tagline}</p>
                        <div className={styles.planPriceRow}>
                          <span className={styles.planPrice}>
                            {tier.currency === 'USD' ? '$' : `${tier.currency} `}
                            {price.toFixed(0)}
                          </span>
                          <span className={styles.planCycle}>/ {billingCycle === 'yearly' ? 'year' : 'month'}</span>
                        </div>
                        <ul className={styles.featureList}>
                          {(tier.features || []).map((feat: string, idx: number) => (
                            <li key={idx} className={styles.featureItem}>
                              <span className={styles.featureCheck}>✓</span>
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Button
                        variant={tier.is_popular ? 'primary' : 'secondary'}
                        isLoading={selectingPlanId === tier.id}
                        disabled={isCurrentSelected}
                        onClick={() => handleSelectSaasPlan(tier.id)}
                      >
                        {isCurrentSelected
                          ? 'Selected (Awaiting Activation)'
                          : paymentGatewayEnabled
                          ? 'Subscribe Now'
                          : 'Choose Plan'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
          */}

          {planStatus === 'pending_quote' && data?.latestInquiry && !showNewInquiryForm && (
            <div className={styles.quoteCard}>
              <div className={styles.quoteCardHeader}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 600 }}>
                    Your Quote Request is Under Review
                  </div>
                  <div style={{ fontSize: '12.5px', opacity: 0.9 }}>
                    Our solutions team is preparing your tailored custom plan &amp; quote
                  </div>
                </div>
                <span className={styles.quoteStatusPill}>In Review</span>
              </div>

              <div className={styles.quoteCardBody}>
                <div>
                  <h3 className={styles.quoteTitle}>Submitted Scope Summary</h3>
                  <div className={styles.chipRow}>
                    {data.latestInquiry.requested_2d ? (
                      <span className={styles.infoChip}>2D Customizer ✓</span>
                    ) : null}
                    {data.latestInquiry.requested_3d ? (
                      <span className={styles.infoChip}>3D Configurator ✓</span>
                    ) : null}
                    {data.latestInquiry.approx_products ? (
                      <span className={styles.infoChip}>
                        Est. Products: {data.latestInquiry.approx_products}
                      </span>
                    ) : null}
                    {data.latestInquiry.approx_variants ? (
                      <span className={styles.infoChip}>
                        Avg. Variants: {data.latestInquiry.approx_variants}
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.breakdownBox}>
                    <div className={styles.breakdownRow}>
                      <span>Submitted On</span>
                      <strong>{formatTimelineTime(data.latestInquiry.created_at)}</strong>
                    </div>
                    <div style={{ fontSize: '13px', color: '#475569', borderTop: '1px solid #e2e8f0', paddingTop: '8px', marginTop: '4px' }}>
                      <strong>Requirements / Notes:</strong>{' '}
                      {data.latestInquiry.notes || 'No additional notes provided.'}
                    </div>
                  </div>
                </div>

                <div className={styles.payBox}>
                  <div>
                    <div className={styles.payAmountLabel}>What Happens Next?</div>
                    <div style={{ fontSize: '13.5px', color: '#334155', lineHeight: 1.55, marginTop: '6px' }}>
                      You will receive your itemized custom quote directly on this page within 3-4 business days. Want to discuss your requirements live?
                    </div>
                  </div>
                  <Flex flexDirection="column" flexGap="0.5rem">
                    <Button onClick={() => window.open(DEMO_CALENDLY_URL, '_blank', 'noopener,noreferrer')}>
                      Schedule a Live Demo
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        if (data?.latestInquiry) {
                          setInquiry({
                            requested_2d: Boolean(data.latestInquiry.requested_2d),
                            requested_3d: Boolean(data.latestInquiry.requested_3d),
                            approx_products: data.latestInquiry.approx_products ? String(data.latestInquiry.approx_products) : '',
                            approx_variants: data.latestInquiry.approx_variants ? String(data.latestInquiry.approx_variants) : '',
                            notes: data.latestInquiry.notes || '',
                          });
                        }
                        setShowNewInquiryForm(true);
                      }}
                    >
                      Submit Updated Request
                    </Button>
                  </Flex>
                </div>
              </div>
            </div>
          )}

          {['pending_quote', 'trial_expired', 'trialing'].includes(planStatus) && (!data?.latestInquiry || showNewInquiryForm) && (
            <div className={styles.inquiryCard}>
              <div className={styles.inquiryGrid}>
                <div className={styles.inquiryFormPane}>
                  <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" marginBottom="xSmall">
                    <h3 className={styles.inquiryHeading} style={{ margin: 0 }}>Request a Custom Plan &amp; Quote</h3>
                    {showNewInquiryForm && (
                      <Button variant="subtle" onClick={() => setShowNewInquiryForm(false)}>
                        Cancel
                      </Button>
                    )}
                  </Flex>
                  <p className={styles.inquirySubtext}>
                    Tell us about your catalog size and customization goals. Our team will prepare a tailored plan within 3-4 business days.
                  </p>

                  <span className={styles.fieldSectionLabel}>Select Customization Capabilities</span>
                  <div className={styles.capabilityGrid}>
                    <label
                      className={`${styles.capabilityCard} ${inquiry.requested_2d ? styles.capabilityCardActive : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={inquiry.requested_2d}
                        onChange={(e) => setInquiry({ ...inquiry, requested_2d: e.target.checked })}
                        style={{ marginTop: '3px' }}
                      />
                      <div>
                        <div className={styles.capabilityTitle}>2D Customizer</div>
                        <div className={styles.capabilityDesc}>
                          Print areas, custom text, artwork uploads &amp; color variants
                        </div>
                      </div>
                    </label>

                    <label
                      className={`${styles.capabilityCard} ${inquiry.requested_3d ? styles.capabilityCardActive : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={inquiry.requested_3d}
                        onChange={(e) => setInquiry({ ...inquiry, requested_3d: e.target.checked })}
                        style={{ marginTop: '3px' }}
                      />
                      <div>
                        <div className={styles.capabilityTitle}>3D Configurator</div>
                        <div className={styles.capabilityDesc}>
                          Interactive 360° models, part swapping &amp; live textures
                        </div>
                      </div>
                    </label>
                  </div>

                  <div className={styles.scopeRow}>
                    <Input
                      label="Estimated Products"
                      type="number"
                      min={1}
                      required
                      placeholder="e.g. 25"
                      value={inquiry.approx_products}
                      onChange={(e) => setInquiry({ ...inquiry, approx_products: e.target.value })}
                    />
                    <Input
                      label="Avg. Variants per Product"
                      type="number"
                      min={0}
                      placeholder="e.g. 8 (optional)"
                      value={inquiry.approx_variants}
                      onChange={(e) => setInquiry({ ...inquiry, approx_variants: e.target.value })}
                    />
                  </div>

                  <Box marginBottom="medium">
                    <Textarea
                      label="Project Requirements &amp; Notes"
                      placeholder="e.g., Front &amp; back T-shirt customization, custom font support, or specific storefront workflows..."
                      value={inquiry.notes}
                      onChange={(e) => setInquiry({ ...inquiry, notes: e.target.value })}
                    />
                  </Box>

                  <Flex flexGap="0.75rem" flexWrap="wrap">
                    <Button onClick={handleInquirySubmit}>Submit Custom Quote Request</Button>
                    <Button
                      variant="secondary"
                      onClick={() => window.open(DEMO_CALENDLY_URL, '_blank', 'noopener,noreferrer')}
                    >
                      Schedule a Demo
                    </Button>
                  </Flex>
                </div>

                <div className={styles.inquiryInfoPane}>
                  <div>
                    <span className={styles.fieldSectionLabel}>How Custom Onboarding Works</span>
                    <div className={styles.stepItem}>
                      <span className={styles.stepBadge}>1</span>
                      <div>
                        <div className={styles.stepTitle}>Catalog &amp; Scope Review</div>
                        <div className={styles.stepDesc}>
                          We review your product count, print areas, or 3D model requirements.
                        </div>
                      </div>
                    </div>
                    <div className={styles.stepItem}>
                      <span className={styles.stepBadge}>2</span>
                      <div>
                        <div className={styles.stepTitle}>Transparent Custom Quote</div>
                        <div className={styles.stepDesc}>
                          Receive a clear one-time setup + monthly plan directly inside this dashboard.
                        </div>
                      </div>
                    </div>
                    <div className={styles.stepItem} style={{ marginBottom: 0 }}>
                      <span className={styles.stepBadge}>3</span>
                      <div>
                        <div className={styles.stepTitle}>Guided Setup &amp; Go-Live</div>
                        <div className={styles.stepDesc}>
                          Our team helps configure your storefront customizer before launch.
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={styles.helpCard}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: '#F8FAFC',
                        border: '1px solid #E5E7EB',
                        color: '#111827',
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                      </svg>
                    </span>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#1e1b4b', marginBottom: '2px' }}>
                        Need Help?
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45 }}>
                        Our team is here to help. Contact us at{' '}
                        <a href="mailto:support@krcustomizer.com" style={{ color: '#4f46e5', fontWeight: 600 }}>
                          support@krcustomizer.com
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className={styles.trustFooter}>
                    <strong>Flexible &amp; Transparent:</strong> Review your quote PDF, request changes anytime before paying, and get dedicated onboarding support.
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {planStatus === 'suspended' && (
        <Panel header="Subscription Suspended">
          <Text marginBottom="medium">
            Your 7-day grace period has expired. Please pay your overdue invoice or contact our team to reactivate your store immediately.
          </Text>
          {pendingInvoice?.payment_link && (
            <Button
              actionType="destructive"
              onClick={() => window.open(pendingInvoice.payment_link, '_blank')}
            >
              Pay Overdue Invoice (Razorpay)
            </Button>
          )}
        </Panel>
      )}

      {(planStatus === 'active' || planStatus === 'past_due') && plan && (
        <>
          <div className={styles.activeOverviewCard}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span>Your Subscription Overview</span>
              </div>
              <H1 marginBottom="xxSmall">{plan.plan_name}</H1>
              <Text color="secondary">
                Billing: {plan.currency} {Number(plan.recurring_price).toFixed(2)} / {plan.billing_cycle}
                {plan.next_billing_date ? ` · Next Renewal: ${plan.next_billing_date.slice(0, 10)}` : ''}
              </Text>

              <Flex flexGap="0.5rem" marginTop="small" flexWrap="wrap">
                {plan.has_ai_editor ? (
                  <Badge label="2D + AI Editor ✓" variant="primary" />
                ) : plan.has_2d ? (
                  <Badge label="2D Customizer ✓" variant="primary" />
                ) : null}
                {plan.has_3d ? <Badge label="3D Configurator ✓" variant="primary" /> : null}
              </Flex>

              <div className={styles.statCardsRow}>
                <div className={styles.statBox}>
                  <div className={styles.statLabel}>Products Used</div>
                  <div className={styles.statValue}>
                    {data?.usage?.products_used ?? 0} / {plan.max_products ?? 'Unlimited'}
                  </div>
                  {plan.max_products ? (
                    <div className={styles.progressTrack} style={{ marginTop: '8px' }}>
                      <div
                        className={styles.progressFill}
                        style={{ width: `${calcPercent(data?.usage?.products_used ?? 0, plan.max_products)}%` }}
                      />
                    </div>
                  ) : null}
                </div>

                {/* <div className={styles.statBox}>
                  <div className={styles.statLabel}>Team Sub-Admins</div>
                  <div className={styles.statValue}>
                    {data?.usage?.sub_admins_used ?? 0} / {plan.max_sub_admins ?? 'Unlimited'}
                  </div>
                </div> */}

                <div className={styles.statBox}>
                  <div className={styles.statLabel}>Maximum Variants</div>
                  <div className={styles.statValue}>
                    {plan.max_variants ? `${plan.max_variants} per store` : 'Unlimited'}
                  </div>
                </div>
              </div>

              <Flex flexGap="0.75rem" flexWrap="wrap">
                <Button onClick={() => setShowUpgradeModal(true)}>Request Plan Upgrade</Button>
              </Flex>

              {plan.cancels_at && (
                <Box marginTop="medium">
                  <Message
                    type="warning"
                    messages={[{ text: `Cancellation scheduled for ${plan.cancels_at.slice(0, 10)}.` }]}
                  />
                </Box>
              )}
            </div>

            <div>
              <Flex justifyContent="flex-end" marginBottom="small">
                <Badge
                  label={plan.status === 'active' ? '✓ ACTIVE' : plan.status.toUpperCase()}
                  variant={plan.status === 'active' ? 'success' : 'danger'}
                />
              </Flex>

              <div className={styles.billingInfoBox}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '14px', fontWeight: 600, color: '#111827', marginBottom: '8px' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>Billing Information</span>
                </div>
                <div className={styles.billingInfoRow}>
                  <span>Subscription Price</span>
                  <strong>
                    {plan.currency} {Number(plan.recurring_price).toFixed(2)}
                  </strong>
                </div>
                <div className={styles.billingInfoRow}>
                  <span>Next Billing Date</span>
                  <strong>
                    {plan.next_billing_date
                      ? new Date(plan.next_billing_date).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })
                      : 'N/A'}
                  </strong>
                </div>
                <div className={styles.billingInfoRow} style={{ textTransform: 'capitalize' }}>
                  <span>Billing Cycle</span>
                  <strong>{plan.billing_cycle}</strong>
                </div>
              </div>

              {!plan.cancels_at && (
                <button
                  type="button"
                  className={styles.cancelLinkBtn}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => setShowCancelModal(true)}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                  </svg>
                  <span>Manage Subscription / Request Cancellation ({plan.cancellation_notice_days || 30} Days Notice)</span>
                </button>
              )}
            </div>
          </div>

          <Box marginTop="medium">
            <Panel header="Billing History & Payments">
              <Table
                columns={[
                  { header: 'Invoice #', hash: 'invoice_number', render: (row: any) => row.invoice_number },
                  {
                    header: 'Payment Type',
                    hash: 'type',
                    render: (row: any) =>
                      row.type === 'initial'
                        ? 'Initial Payment'
                        : row.type === 'renewal'
                          ? 'Recurring Renewal'
                          : row.type === 'addon'
                            ? 'Plan Add-on'
                            : row.type,
                  },
                  {
                    header: 'Amount',
                    hash: 'amount',
                    render: (row: any) => `${row.currency} ${Number(row.amount).toFixed(2)}`,
                  },
                  {
                    header: 'Status',
                    hash: 'status',
                    render: (row: any) => (
                      <Badge
                        label={row.status === 'paid' ? '✓ Paid' : row.status.toUpperCase()}
                        variant={row.status === 'paid' ? 'success' : row.status === 'overdue' ? 'danger' : 'secondary'}
                      />
                    ),
                  },
                  {
                    header: 'Action',
                    hash: 'action',
                    render: (row: any) => (
                      <Flex flexGap="0.5rem">
                        <Button
                          variant="secondary"
                          onClick={() => openInvoicePreview(row.id, row.invoice_number)}
                        >
                          Download PDF
                        </Button>
                        {row.status !== 'paid' && (
                          <Button isLoading={payingRazorpay} onClick={() => handleRazorpayPay(row.id)}>
                            Pay Now with Razorpay
                          </Button>
                        )}
                      </Flex>
                    ),
                  },
                ]}
                items={data?.invoices || []}
              />
            </Panel>
          </Box>
        </>
      )}

      {(data?.timeline || []).length > 0 && (
        <div className={styles.timelineCard}>
          <h3 className={styles.timelineHeading}>
            {planStatus === 'active' || planStatus === 'past_due'
              ? 'Subscription Activity & History'
              : 'Quote & Activity Timeline'}
          </h3>
          <div className={styles.timelineList}>
            {(data.timeline || []).map((ev: any) => {
              const d = ev.details || {};
              return (
                <div key={ev.id} className={styles.timelineItem}>
                  <span className={styles.timelineDot} />
                  <div className={styles.timelineMeta}>
                    <span className={styles.timelineTitle}>{ev.title}</span>
                    <span className={styles.timelineTime}>
                      {ev.actor === 'admin' ? 'KR Team' : ev.actor === 'merchant' ? 'You' : 'System'} ·{' '}
                      {formatTimelineTime(ev.created_at)}
                    </span>
                  </div>
                  <div className={styles.timelineDetail}>
                    {ev.event_type === 'quote_sent' && (
                      <>
                        Total: <strong>{d.currency} {Number(d.total_amount || 0).toFixed(2)}</strong> (Setup:{' '}
                        {Number(d.setup_fee || 0).toFixed(2)} + Recurring: {Number(d.recurring_price || 0).toFixed(2)} /{' '}
                        {d.billing_cycle}) · Limits: {d.max_products ?? 'Unlimited'} Products,{' '}
                        {d.max_variants ?? 'Unlimited'} Variants
                        {d.contract_notes ? ` · Notes: "${d.contract_notes}"` : ''}
                      </>
                    )}
                    {ev.event_type === 'revision_requested' && (
                      <>
                        Requested changes: &ldquo;{d.notes}&rdquo;
                        {d.previous_quote ? (
                          <div style={{ marginTop: '4px', color: '#64748b' }}>
                            Previous Quote ({d.previous_quote.invoice_number}): {d.previous_quote.currency}{' '}
                            {Number(d.previous_quote.total_amount || 0).toFixed(2)} (Setup:{' '}
                            {Number(d.previous_quote.setup_fee || 0).toFixed(2)} + Recurring:{' '}
                            {Number(d.previous_quote.recurring_price || 0).toFixed(2)})
                          </div>
                        ) : null}
                      </>
                    )}
                    {ev.event_type === 'inquiry_submitted' && (
                      <>
                        Modules: {(d.modules || []).join(', ') || '2D'} · Est. Products: {d.approx_products ?? '-'} · Avg.
                        Variants: {d.approx_variants ?? '-'}
                        {d.notes ? ` · "${d.notes}"` : ''}
                      </>
                    )}
                    {ev.event_type === 'upgrade_requested' && (
                      <>
                        Request: <strong>{String(d.addon_type || '').replace(/_/g, ' ')}</strong>
                        {d.notes ? ` · "${d.notes}"` : ''}
                      </>
                    )}
                    {ev.event_type === 'plan_activated' && (
                      <>
                        Paid {d.currency} {Number(d.amount || 0).toFixed(2)} · Plan: {d.plan_name}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <UpgradeRequestModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        onSuccess={() => {
          setMessage({ type: 'success', text: 'Upgrade request sent to KR Customizer team.' });
          fetchBilling();
        }}
      />

      <Modal
        isOpen={showCancelModal}
        onClose={() => !cancelling && setShowCancelModal(false)}
      >
        <div style={{ padding: '20px 24px', fontFamily: "'Poppins', sans-serif" }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '14px',
              paddingBottom: '16px',
              borderBottom: '1px solid #E5E7EB',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#DC2626',
                  flexShrink: 0,
                }}
                aria-hidden="true"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </span>
              <div>
                <h3 style={{ margin: '0 0 3px 0', fontSize: '18px', fontWeight: 600, color: '#111827' }}>
                  Request Subscription Cancellation
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#6B7280' }}>
                  Review your plan terms before scheduling cancellation
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              disabled={cancelling}
              onClick={() => setShowCancelModal(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: '1px solid #E5E7EB',
                background: '#FFFFFF',
                color: '#6B7280',
                cursor: cancelling ? 'not-allowed' : 'pointer',
                flexShrink: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E5E7EB',
              borderRadius: '12px',
              padding: '14px 16px',
              marginBottom: '16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px',
              fontSize: '13px',
            }}
          >
            <div>
              <div style={{ fontSize: '11.5px', color: '#6B7280', marginBottom: '2px' }}>Active Plan</div>
              <div style={{ fontWeight: 600, color: '#111827' }}>{plan?.plan_name || 'Custom Plan'}</div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: '#6B7280', marginBottom: '2px' }}>Recurring Billing</div>
              <div style={{ fontWeight: 600, color: '#111827' }}>
                {plan?.currency || 'USD'} {Number(plan?.recurring_price || 0).toFixed(2)} / {plan?.billing_cycle || 'monthly'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: '#6B7280', marginBottom: '2px' }}>Cancellation Notice</div>
              <div style={{ fontWeight: 600, color: '#111827' }}>{plan?.cancellation_notice_days || 30} Days</div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: '#6B7280', marginBottom: '2px' }}>Minimum Commitment</div>
              <div style={{ fontWeight: 600, color: '#111827' }}>
                {plan?.min_commitment_months ? `${plan.min_commitment_months} Month(s)` : 'None'}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '20px', fontSize: '13px', color: '#4B5563', lineHeight: 1.6 }}>
            <div style={{ fontWeight: 600, color: '#111827', marginBottom: '6px' }}>What happens next:</div>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li>Your storefront 2D/3D customizer remains fully active until the scheduled end date.</li>
              <li>Automatic renewals will stop after your final billing cycle completes.</li>
              <li>
                Need adjustments instead? Contact{' '}
                <a href="mailto:support@krcustomizer.com" style={{ color: '#111827', fontWeight: 600 }}>
                  support@krcustomizer.com
                </a>{' '}
                anytime.
              </li>
            </ul>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '12px',
              paddingTop: '16px',
              borderTop: '1px solid #E5E7EB',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="krBtnPrimary"
              style={{ flex: '1 1 180px' }}
              disabled={cancelling}
              onClick={() => setShowCancelModal(false)}
            >
              Keep My Subscription
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelRequest}
              style={{
                flex: '1 1 180px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                background: '#FFFFFF',
                color: '#DC2626',
                border: '1.5px solid #DC2626',
                borderRadius: '9999px',
                padding: '9px 20px',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: cancelling ? 'not-allowed' : 'pointer',
                opacity: cancelling ? 0.65 : 1,
              }}
            >
              {cancelling ? 'Submitting...' : 'Confirm Cancellation'}
            </button>
          </div>
        </div>
      </Modal>

      {invoicePreview.open && (
        <div
          onClick={() => setInvoicePreview({ open: false, loading: false, html: '', title: 'Invoice Preview' })}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.65)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '1040px',
              background: '#ffffff',
              borderRadius: '16px',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.3)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '92vh',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 20px',
                background: '#111827',
                color: '#ffffff',
                borderBottom: '2px solid #FFD400',
              }}
            >
              <div style={{ fontSize: '15px', fontWeight: 600 }}>{invoicePreview.title}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  disabled={invoicePreview.loading}
                  onClick={() => {
                    invoiceIframeRef.current?.contentWindow?.focus();
                    invoiceIframeRef.current?.contentWindow?.print();
                  }}
                  style={{
                    background: '#FFD400',
                    color: '#111827',
                    border: '1.5px solid #FFD400',
                    borderRadius: '9999px',
                    padding: '6px 16px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: invoicePreview.loading ? 'not-allowed' : 'pointer',
                  }}
                >
                  Print / Save as PDF
                </button>
                <button
                  type="button"
                  onClick={() => setInvoicePreview({ open: false, loading: false, html: '', title: 'Invoice Preview' })}
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    width: '32px',
                    height: '32px',
                    fontSize: '18px',
                    lineHeight: '32px',
                    cursor: 'pointer',
                  }}
                  aria-label="Close invoice preview"
                >
                  ×
                </button>
              </div>
            </div>
            <div style={{ flex: 1, background: '#f7f8fa', overflow: 'hidden' }}>
              {invoicePreview.loading ? (
                <div style={{ padding: '60px 20px', textAlign: 'center', color: '#4b5563', fontSize: '14px' }}>
                  Loading invoice...
                </div>
              ) : (
                <iframe
                  ref={invoiceIframeRef}
                  title={invoicePreview.title}
                  srcDoc={invoicePreview.html}
                  style={{ width: '100%', height: '80vh', border: 'none', display: 'block', background: '#f7f8fa' }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </Box>
  );
}
