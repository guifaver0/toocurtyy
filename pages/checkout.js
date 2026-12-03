import Head from 'next/head';
import { useEffect, useState, useRef } from 'react';

const PRODUCTION_DAYS = 15;

function totalDeliveryDays(shipping) {
  return PRODUCTION_DAYS + Number(shipping.delivery_time);
}

export default function Checkout() {
  const [cart, setCart] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [payment, setPayment] = useState('pix');
  const [shipping, setShipping] = useState(null);
  const [shippingOptions, setShippingOptions] = useState([]);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const shippingRequest = useRef(0);
  const submittingRef = useRef(false);
  const pixInputRef = useRef(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    cep: '',
    address: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('toocurty-cart');
      const parsed = saved ? JSON.parse(saved) : [];
      setCart(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      console.error('Erro ao carregar carrinho:', error);
      setCart([]);
    }

    setLoaded(true);
  }, []);

  const subtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price) * Number(item.quantity),
    0
  );

  const totalQuantity = cart.reduce(
    (total, item) => total + Number(item.quantity),
    0
  );

  const shippingPrice = shipping ? Number(shipping.price) : 0;
  const grandTotal = subtotal + shippingPrice;

  const formatPrice = (value) =>
    Number(value).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });

  // =====================================
  // COPIAR CÓDIGO PIX
  // =====================================

  async function copyPixCode() {
    const code = orderResult?.payment?.qr_code;

    if (!code) return;

    setCopyError('');
    setCopied(false);

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      if (pixInputRef.current) {
        pixInputRef.current.focus();
        pixInputRef.current.select();
      }

      setCopyError(
        'Não foi possível copiar automaticamente. Copie o código selecionado manualmente.'
      );
    }
  }

  function updateField(event) {
    const { name, value } = event.target;

    if (name === 'cep') {
      const digits = value.replace(/\D/g, '').slice(0, 8);

      const formatted = digits.replace(
        /^(\d{5})(\d)/,
        '$1-$2'
      );

      shippingRequest.current += 1;

      setShipping(null);
      setShippingOptions([]);
      setShippingError('');
      setShippingLoading(false);

      setForm((previous) => ({
        ...previous,
        cep: formatted,
        address: '',
        neighborhood: '',
        city: '',
        state: '',
      }));

      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function calculateShipping() {
    const cep = form.cep.replace(/\D/g, '');

    if (cep.length !== 8) {
      setShippingError('Informe um CEP válido.');
      return;
    }

    if (totalQuantity < 1) {
      setShippingError('Seu carrinho está vazio.');
      return;
    }

    const requestId = ++shippingRequest.current;

    setShippingLoading(true);
    setShippingError('');
    setShipping(null);
    setShippingOptions([]);

    try {
      const cepResponse = await fetch(
        `https://viacep.com.br/ws/${cep}/json/`
      );

      if (!cepResponse.ok) {
        throw new Error('Erro ao consultar CEP.');
      }

      const cepData = await cepResponse.json();

      if (cepData.erro) {
        throw new Error('CEP não encontrado.');
      }

      if (requestId !== shippingRequest.current) return;

      setForm((previous) => ({
        ...previous,
        address: cepData.logradouro || '',
        neighborhood: cepData.bairro || '',
        city: cepData.localidade || '',
        state: cepData.uf || '',
      }));

      const shippingResponse = await fetch('/api/shipping', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cep,
          quantity: totalQuantity,
        }),
      });

      const shippingData = await shippingResponse.json();

      if (requestId !== shippingRequest.current) return;

      if (!shippingResponse.ok) {
        throw new Error(
          shippingData.error || 'Erro ao calcular frete.'
        );
      }

      if (!Array.isArray(shippingData.options)) {
        throw new Error(
          'Resposta inválida do serviço de frete.'
        );
      }

      const options = shippingData.options
        .filter(
          (option) =>
            Number.isFinite(Number(option.price)) &&
            Number(option.price) >= 0 &&
            option.delivery_time != null &&
            String(option.delivery_time).trim() !== '' &&
            Number.isInteger(Number(option.delivery_time)) &&
            Number(option.delivery_time) >= 0
        )
        .sort((a, b) => Number(a.price) - Number(b.price));

      if (options.length === 0) {
        throw new Error(
          'Nenhuma opção de entrega disponível para este CEP.'
        );
      }

      setShippingOptions(options);
      setShipping(null);

    } catch (error) {
      if (requestId !== shippingRequest.current) return;

      console.error('Erro ao calcular frete:', error);

      setShippingError(
        error.message || 'Não foi possível calcular o frete.'
      );
    } finally {
      if (requestId === shippingRequest.current) {
        setShippingLoading(false);
      }
    }
  }

  // =====================================
  // REGISTRAR PEDIDO E GERAR PIX
  // =====================================

  async function finishOrder(event) {
    event.preventDefault();

    if (
      submittingRef.current ||
      submitting ||
      shippingLoading
    ) return;

    const required = [
      'name',
      'email',
      'phone',
      'cep',
      'address',
      'number',
      'neighborhood',
      'city',
      'state',
    ];

    if (required.some((field) => !form[field].trim())) {
      alert('Preencha todos os campos obrigatórios.');
      return;
    }

    if (cart.length === 0) {
      alert('Seu carrinho está vazio.');
      return;
    }

    if (!shipping) {
      alert('Calcule e selecione uma opção de frete.');
      return;
    }

    if (payment !== 'pix') {
      alert('O pagamento por cartão ainda não está disponível.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const items = cart.map((item) => ({
        product_id: Number(item.product_id ?? item.id),
        size: item.size,
        color: item.color,
        quantity: Number(item.quantity),
      }));

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        body: JSON.stringify({
          customer: {
            name: form.name,
            email: form.email,
            phone: form.phone,
          },
          address: {
            cep: form.cep,
            street: form.address,
            number: form.number,
            complement: form.complement,
            neighborhood: form.neighborhood,
            city: form.city,
            state: form.state,
          },
          payment_method: 'pix',
          shipping_service_id: shipping.id,
          items,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || 'Não foi possível registrar seu pedido.'
        );
      }

      setOrderResult(result);
      setCart([]);

      try {
        localStorage.removeItem('toocurty-cart');
      } catch {
        console.warn('Não foi possível limpar o carrinho local.');
      }

    } catch (error) {
      console.error('Erro ao finalizar pedido:', error);

      alert(
        'Não foi possível confirmar o registro do pedido. Verifique se ele foi criado antes de tentar novamente.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!loaded) return <p>LOADING CHECKOUT...</p>;

  // =====================================
  // CONFIRMAÇÃO DO PEDIDO E PAGAMENTO PIX
  // =====================================

  if (orderResult) {
    const finalTotal =
      orderResult.grand_total != null
        ? Number(orderResult.grand_total)
        : null;

    const deliveryDays =
      orderResult.delivery_days != null
        ? Number(orderResult.delivery_days)
        : null;

    const pix = orderResult.payment;

    const hasPix =
      orderResult.payment_method === 'pix' &&
      pix?.success === true &&
      typeof pix.qr_code === 'string' &&
      pix.qr_code.length > 0;

    const qrImage =
      hasPix &&
      typeof pix.qr_code_base64 === 'string' &&
      /^[A-Za-z0-9+/=\r\n]+$/.test(pix.qr_code_base64)
        ? `data:image/png;base64,${pix.qr_code_base64}`
        : null;

    return (
      <>
        <Head>
          <title>ORDER RECEIVED — TOOCURTY</title>
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1"
          />
        </Head>

        <main className="success">
          <span>TOOCURTY</span>

          <h1>ORDER RECEIVED.</h1>

          <p>Seu pedido foi registrado com sucesso.</p>

          <div className="details">
            <p>
              PEDIDO:
              <strong>#{orderResult.order_id}</strong>
            </p>

            <p>
              TOTAL DA COMPRA:
              <strong>
                {finalTotal !== null &&
                Number.isFinite(finalTotal)
                  ? formatPrice(finalTotal)
                  : 'Indisponível'}
              </strong>
            </p>

            <p>
              ENTREGA:
              <strong>
                {deliveryDays !== null &&
                Number.isFinite(deliveryDays)
                  ? `Até ${deliveryDays} dias úteis`
                  : 'A confirmar'}
              </strong>
            </p>

            <p>
              PAGAMENTO:
              <strong>
                {hasPix ? 'AGUARDANDO PIX' : 'PENDENTE'}
              </strong>
            </p>
          </div>

          {hasPix && (
            <section className="pix-box">
              <span className="pix-label">
                PAY WITH PIX.
              </span>

              <h2>
                {formatPrice(pix.total ?? finalTotal)}
              </h2>

              {qrImage && (
                <div className="qr-wrapper">
                  <img
                    src={qrImage}
                    alt="QR Code para pagamento PIX"
                    className="qr-code"
                  />
                </div>
              )}

              <p className="pix-instructions">
                {qrImage
                  ? 'Escaneie o QR Code com o aplicativo do seu banco ou utilize o código PIX abaixo.'
                  : 'Copie o código PIX abaixo para realizar o pagamento.'}
              </p>

              <label
                className="copy-label"
                htmlFor="pix-code"
              >
                PIX COPIA E COLA
              </label>

              <input
                id="pix-code"
                ref={pixInputRef}
                className="pix-code"
                value={pix.qr_code}
                readOnly
                onClick={(event) =>
                  event.target.select()
                }
              />

              <button
                type="button"
                className="copy-button"
                onClick={copyPixCode}
              >
                {copied
                  ? '✓ CÓDIGO COPIADO'
                  : 'COPIAR CÓDIGO PIX'}
              </button>

              <div aria-live="polite">
                {copyError && (
                  <p className="copy-error">
                    {copyError}
                  </p>
                )}

                {copied && (
                  <p className="copy-feedback">
                    Código copiado com sucesso.
                  </p>
                )}
              </div>

              <div className="payment-status">
                <span className="status-dot" />
                AGUARDANDO PAGAMENTO
              </div>

              <p className="test-notice">
                AMBIENTE DE TESTE — NÃO REALIZE
                PAGAMENTOS REAIS.
              </p>

              <p className="pix-warning">
                Não atualize ou feche esta página.
                A recuperação do PIX ainda não está
                disponível.
              </p>
            </section>
          )}

          {!hasPix && (
            <div className="payment-error" role="alert">
              <strong>PAYMENT PENDING.</strong>

              <p>
                {orderResult.payment_error ||
                  'O pagamento ainda não está disponível.'}
              </p>

              <p>
                Seu pedido está registrado.
                Não crie outro pedido para tentar novamente.
              </p>
            </div>
          )}

          <p className="pending">
            O prazo de entrega começa a contar após
            a confirmação do pagamento.
            A confirmação automática ainda não está
            disponível nesta etapa de teste.
          </p>

          <a href="/">RETURN TO STORE ↗️</a>
        </main>

        <style jsx>{`
          .success {
            min-height: 100vh;
            padding: 45px 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            color: #202f65;
            background: #f8f7f2;
            font-family: Arial, Helvetica, sans-serif;
            box-sizing: border-box;
          }

          .success > span {
            font-size: 18px;
            font-weight: bold;
            letter-spacing: 2px;
          }

          h1 {
            font-size: clamp(35px, 7vw, 65px);
            letter-spacing: -3px;
            margin: 35px 0 15px;
          }

          .success > p {
            font-size: 14px;
          }

          .details {
            box-sizing: border-box;
            width: 100%;
            max-width: 400px;
            margin: 25px 0 15px;
            padding: 25px;
            background: #eeece5;
            text-align: left;
            font-size: 12px;
          }

          .details p {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            margin: 0;
            padding: 13px 0;
            border-bottom: 1px solid #d6d4cb;
          }

          .details p:first-child {
            padding-top: 0;
          }

          .details p:last-child {
            border-bottom: none;
            padding-bottom: 0;
          }

          .details strong {
            text-align: right;
          }

          .pix-box {
            width: 100%;
            max-width: 400px;
            box-sizing: border-box;
            padding: 25px;
            border: 1px solid #d6d4cb;
            margin-top: 5px;
          }

          .pix-label {
            display: block;
            font-size: 12px;
            font-weight: bold;
            letter-spacing: 2px;
          }

          .pix-box h2 {
            font-size: 30px;
            letter-spacing: -1px;
            margin: 15px 0 20px;
          }

          .qr-wrapper {
            display: inline-flex;
            justify-content: center;
            align-items: center;
            padding: 15px;
            background: #ffffff;
          }

          .qr-code {
            display: block;
            width: 190px;
            height: 190px;
            max-width: 100%;
            object-fit: contain;
          }

          .pix-instructions {
            font-size: 11px;
            line-height: 1.8;
            color: #777;
            margin: 20px 0;
          }

          .copy-label {
            display: block;
            text-align: left;
            font-size: 9px;
            letter-spacing: 1px;
            margin-bottom: 8px;
          }

          .pix-code {
            display: block;
            width: 100%;
            box-sizing: border-box;
            border: 1px solid #deddd5;
            background: #eeece5;
            padding: 13px;
            color: #202f65;
            font-size: 11px;
            outline-color: #202f65;
          }

          .copy-button {
            display: block;
            width: 100%;
            padding: 17px 10px;
            background: #202f65;
            color: white;
            border: none;
            font-size: 10px;
            letter-spacing: 1px;
            cursor: pointer;
            margin-top: 10px;
            transition: opacity 0.2s;
          }

          .copy-button:hover {
            opacity: 0.85;
          }

          .copy-feedback {
            color: #38734d;
            font-size: 10px;
          }

          .copy-error {
            color: #9a273d;
            font-size: 10px;
            line-height: 1.6;
          }

          .payment-status {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 8px;
            font-size: 9px;
            letter-spacing: 1px;
            margin-top: 22px;
          }

          .status-dot {
            width: 7px;
            height: 7px;
            background: #b28c42;
            border-radius: 50%;
          }

          .test-notice {
            font-size: 9px;
            line-height: 1.6;
            color: #9a273d;
            margin: 18px 0 0;
          }

          .pix-warning {
            font-size: 10px;
            color: #777;
            line-height: 1.6;
            margin-bottom: 0;
          }

          .payment-error {
            width: 100%;
            max-width: 400px;
            box-sizing: border-box;
            padding: 20px;
            border: 1px solid #d6d4cb;
            font-size: 11px;
            line-height: 1.7;
            color: #9a273d;
          }

          .success .pending {
            max-width: 400px;
            color: #777;
            font-size: 10px;
            line-height: 1.6;
            margin-top: 20px;
          }

          a {
            margin-top: 25px;
            color: #202f65;
            font-size: 11px;
            letter-spacing: 1px;
          }

          @media (max-width: 380px) {
            .pix-box {
              padding: 18px;
            }

            .details {
              padding: 18px;
            }
          }
        `}</style>

        <style jsx global>{`
          body {
            margin: 0;
            background: #f8f7f2;
          }
        `}</style>
      </>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="empty">
        <h1>YOUR BAG IS EMPTY.</h1>

        <a href="/">RETURN TO STORE</a>

        <style jsx>{`
          .empty {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 20px;
            color: #202f65;
          }
        `}</style>
      </main>
    );
  }

  return (
    <>
      <Head>
        <title>CHECKOUT — TOOCURTY</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
      </Head>

      <main className="checkout">
        <header>
          <a href="/" className="logo">
            TOOCURTY
          </a>

          <span>SECURE CHECKOUT</span>
        </header>

        <h1>
          CHECKOUT<span>.</span>
        </h1>

        <form onSubmit={finishOrder}>
          <fieldset disabled={submitting}>
            <div className="layout">
              <div className="sections">

                <section>
                  <span className="step">
                    01 — CONTACT INFORMATION
                  </span>

                  <input
                    name="name"
                    placeholder="Full name"
                    value={form.name}
                    onChange={updateField}
                    required
                  />

                  <input
                    name="email"
                    type="email"
                    placeholder="Email address"
                    value={form.email}
                    onChange={updateField}
                    required
                  />

                  <input
                    name="phone"
                    placeholder="Phone"
                    value={form.phone}
                    onChange={updateField}
                    required
                  />
                </section>

                <section>
                  <span className="step">
                    02 — SHIPPING ADDRESS
                  </span>

                  <div className="two">
                    <input
                      name="cep"
                      placeholder="CEP"
                      inputMode="numeric"
                      maxLength={9}
                      value={form.cep}
                      onChange={updateField}
                      required
                    />

                    <button
                      type="button"
                      className="cep-button"
                      onClick={calculateShipping}
                      disabled={shippingLoading}
                    >
                      {shippingLoading
                        ? 'CALCULATING...'
                        : 'CALCULATE SHIPPING'}
                    </button>
                  </div>

                  {shippingError && (
                    <p className="shipping-error" role="alert">
                      {shippingError}
                    </p>
                  )}

                  <input
                    name="address"
                    placeholder="Street"
                    value={form.address}
                    onChange={updateField}
                    required
                  />

                  <div className="two">
                    <input
                      name="number"
                      placeholder="Number"
                      value={form.number}
                      onChange={updateField}
                      required
                    />

                    <input
                      name="complement"
                      placeholder="Complement (optional)"
                      value={form.complement}
                      onChange={updateField}
                    />
                  </div>

                  <input
                    name="neighborhood"
                    placeholder="Neighborhood"
                    value={form.neighborhood}
                    onChange={updateField}
                    required
                  />

                  <div className="two">
                    <input
                      name="city"
                      placeholder="City"
                      value={form.city}
                      onChange={updateField}
                      required
                    />

                    <input
                      name="state"
                      placeholder="State"
                      value={form.state}
                      onChange={updateField}
                      required
                    />
                  </div>
                </section>

                <section>
                  <span className="step">
                    03 — SHIPPING METHOD
                  </span>

                  <div className="production-notice">
                    <strong>MADE TO ORDER.</strong>

                    <p>
                      Nossas peças são produzidas especialmente
                      para você. O prazo de entrega inclui até
                      {' '}{PRODUCTION_DAYS} dias úteis de produção,
                      além do prazo da transportadora, contados
                      a partir da confirmação do pagamento.
                    </p>
                  </div>

                  {shippingLoading && (
                    <p className="notice">
                      Consultando transportadoras...
                    </p>
                  )}

                  {!shippingLoading &&
                    shippingOptions.length === 0 && (
                      <p className="notice">
                        Informe seu CEP e calcule o frete
                        para visualizar as opções de entrega.
                      </p>
                    )}

                  <div className="shipping-options">
                    {shippingOptions.map((option, index) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={shipping?.id === option.id}
                        className={`shipping-option ${
                          shipping?.id === option.id
                            ? 'selected'
                            : ''
                        }`}
                        onClick={() => setShipping(option)}
                      >
                        <div className="shipping-info">
                          <strong>{option.company}</strong>

                          <span>{option.name}</span>

                          <small className="delivery-deadline">
                            Entrega em até{' '}
                            {totalDeliveryDays(option)} dias úteis
                          </small>

                          <small>
                            {PRODUCTION_DAYS} dias úteis de produção
                            {' + '}
                            {option.delivery_time} de transporte
                          </small>

                          {index === 0 && (
                            <span className="cheapest">
                              LOWEST PRICE
                            </span>
                          )}
                        </div>

                        <div className="shipping-value">
                          <strong>
                            {formatPrice(option.price)}
                          </strong>

                          <b>
                            {shipping?.id === option.id
                              ? '✓'
                              : '○'}
                          </b>
                        </div>
                      </button>
                    ))}
                  </div>

                  {shipping && (
                    <p className="shipping-selected">
                      ✓ Frete selecionado: {shipping.company}
                      {' — '}
                      {shipping.name}
                      <br />
                      Entrega estimada em até{' '}
                      {totalDeliveryDays(shipping)} dias úteis.
                    </p>
                  )}
                </section>

                <section>
                  <span className="step">
                    04 — PAYMENT METHOD
                  </span>

                  <button
                    type="button"
                    className={`payment ${
                      payment === 'pix' ? 'selected' : ''
                    }`}
                    onClick={() => setPayment('pix')}
                    aria-pressed={payment === 'pix'}
                  >
                    <span>PIX</span>
                    <small>Instant payment</small>

                    <b>{payment === 'pix' ? '✓' : '○'}</b>
                  </button>

                  <button
                    type="button"
                    className="payment unavailable"
                    disabled
                  >
                    <span>CREDIT CARD</span>
                    <small>Coming soon</small>

                    <b>○</b>
                  </button>

                  <p className="notice">
                    O QR Code e o código PIX serão
                    disponibilizados após o registro do pedido.
                    Pagamento em ambiente de teste.
                  </p>
                </section>
              </div>

              <aside>
                <h2>YOUR ORDER</h2>

                {cart.map((item) => (
                  <div
                    className="item"
                    key={`${item.id}-${item.size}-${item.color}`}
                  >
                    <img src={item.image} alt={item.name} />

                    <div>
                      <strong>{item.name}</strong>

                      <small>
                        {item.color} / {item.size}
                      </small>

                      <small>QTY: {item.quantity}</small>
                    </div>

                    <span>
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}

                <div className="total">
                  <span>SUBTOTAL</span>

                  <strong>{formatPrice(subtotal)}</strong>
                </div>

                <div className="total">
                  <span>SHIPPING</span>

                  <span>
                    {shippingLoading
                      ? 'CALCULATING...'
                      : shipping
                      ? formatPrice(shippingPrice)
                      : 'NOT SELECTED'}
                  </span>
                </div>

                {shipping && (
                  <div className="shipping-summary">
                    <strong>
                      {shipping.company} — {shipping.name}
                    </strong>

                    <small>
                      Produção: até {PRODUCTION_DAYS} dias úteis
                    </small>

                    <small>
                      Transporte: {shipping.delivery_time} dias úteis
                    </small>

                    <div className="delivery-summary">
                      <span>PRAZO TOTAL ESTIMADO</span>

                      <strong>
                        Até {totalDeliveryDays(shipping)} dias úteis
                      </strong>

                      <small>
                        Após a confirmação do pagamento.
                      </small>
                    </div>
                  </div>
                )}

                <div className="grand-total">
                  <span>
                    {shipping
                      ? 'ESTIMATED TOTAL'
                      : 'TOTAL WITHOUT SHIPPING'}
                  </span>

                  <strong>{formatPrice(grandTotal)}</strong>
                </div>

                <button
                  type="submit"
                  className="finish"
                  disabled={
                    submitting ||
                    shippingLoading ||
                    !shipping
                  }
                >
                  {submitting
                    ? 'GENERATING PIX...'
                    : 'CONTINUE TO PAYMENT ↗️'}
                </button>

                {submitting && (
                  <p className="checkout-warning" role="status">
                    Estamos registrando seu pedido e gerando
                    o PIX. Aguarde e não feche esta página.
                  </p>
                )}

                {!shipping && (
                  <p className="checkout-warning">
                    Selecione uma opção de entrega
                    para continuar.
                  </p>
                )}

                <a href="/carrinho" className="back">
                  BACK TO BAG
                </a>
              </aside>
            </div>
          </fieldset>
        </form>

        <footer>
          TOOCURTY — MADE TO BE DIFFERENT.
        </footer>
      </main>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #f8f7f2;
          color: #202f65;
          font-family: Arial, Helvetica, sans-serif;
        }

        button, input {
          font-family: inherit;
        }

        fieldset {
          border: 0;
          padding: 0;
          margin: 0;
          min-width: 0;
        }

        .checkout {
          padding: 0 7%;
        }

        .checkout header {
          height: 85px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e9e7df;
        }

        .logo {
          font-size: 23px;
          font-weight: bold;
          letter-spacing: 1px;
          text-decoration: none;
          color: #202f65;
        }

        .checkout header span, .step {
          font-size: 10px;
          letter-spacing: 1.5px;
        }

        .checkout > h1 {
          font-size: clamp(42px, 7vw, 70px);
          letter-spacing: -4px;
          margin: 55px 0 40px;
        }

        .checkout > h1 span {
          color: #9a273d;
        }

        .layout {
          display: grid;
          grid-template-columns: 1.5fr 0.9fr;
          gap: 65px;
          align-items: start;
        }

        .sections {
          min-width: 0;
        }

        .sections section {
          margin-bottom: 45px;
          padding-bottom: 35px;
          border-bottom: 1px solid #deddd5;
        }

        .step {
          display: block;
          margin-bottom: 25px;
          font-weight: bold;
        }

        .sections input {
          width: 100%;
          min-width: 0;
          padding: 16px;
          margin-bottom: 13px;
          border: 1px solid #deddd5;
          background: white;
          outline-color: #202f65;
          font-size: 12px;
          color: #202f65;
        }

        .two {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .cep-button {
          height: 47px;
          border: 1px solid #202f65;
          background: transparent;
          color: #202f65;
          font-size: 9px;
          letter-spacing: 1px;
          cursor: pointer;
          margin-bottom: 13px;
        }

        .cep-button:hover:not(:disabled) {
          background: #202f65;
          color: white;
        }

        .cep-button:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .shipping-error {
          color: #9a273d;
          font-size: 11px;
          line-height: 1.6;
          margin: 0 0 15px;
        }

        .production-notice {
          background: #eeece5;
          border-left: 3px solid #202f65;
          padding: 18px;
          margin-bottom: 20px;
          color: #202f65;
        }

        .production-notice strong {
          font-size: 11px;
          letter-spacing: 1.5px;
        }

        .production-notice p {
          font-size: 11px;
          line-height: 1.8;
          margin: 8px 0 0;
        }

        .shipping-options {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .shipping-option {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          background: white;
          border: 1px solid #deddd5;
          padding: 18px;
          color: #202f65;
          cursor: pointer;
          text-align: left;
          transition: background 0.2s, border-color 0.2s;
        }

        .shipping-option:hover {
          border-color: #202f65;
        }

        .shipping-option.selected {
          border-color: #202f65;
          background: #f0f0ed;
        }

        .shipping-info {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .shipping-info strong {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .shipping-info span {
          font-size: 11px;
        }

        .shipping-info small {
          color: #777;
          font-size: 10px;
        }

        .shipping-info .delivery-deadline {
          color: #202f65;
          font-weight: bold;
          font-size: 11px;
        }

        .shipping-info .cheapest {
          align-self: flex-start;
          background: #202f65;
          color: white;
          font-size: 8px;
          padding: 5px 7px;
          letter-spacing: 1px;
          margin-top: 4px;
        }

        .shipping-value {
          display: flex;
          align-items: center;
          gap: 14px;
          white-space: nowrap;
        }

        .shipping-value strong {
          font-size: 12px;
        }

        .shipping-value b {
          font-size: 15px;
        }

        .shipping-selected {
          font-size: 11px;
          color: #202f65;
          margin-top: 15px;
          line-height: 1.6;
        }

        .payment {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 7px;
          width: 100%;
          padding: 20px;
          margin-bottom: 12px;
          background: white;
          border: 1px solid #deddd5;
          color: #202f65;
          cursor: pointer;
          text-align: left;
        }

        .payment.selected {
          border: 1px solid #202f65;
          background: #f0f0ed;
        }

        .payment.unavailable {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .payment span {
          font-size: 11px;
          font-weight: bold;
          letter-spacing: 1px;
        }

        .payment small {
          font-size: 10px;
          color: #888;
        }

        .payment b {
          position: absolute;
          right: 20px;
          top: 25px;
        }

        .notice {
          font-size: 10px;
          line-height: 1.7;
          color: #888;
          margin-top: 20px;
        }

        aside {
          background: #eeece5;
          padding: 27px;
          min-width: 0;
        }

        aside h2 {
          font-size: 12px;
          letter-spacing: 1.5px;
          margin: 0 0 25px;
        }

        .item {
          display: grid;
          grid-template-columns: 65px 1fr auto;
          gap: 12px;
          margin-bottom: 20px;
          align-items: start;
        }

        .item img {
          width: 65px;
          height: 80px;
          object-fit: cover;
        }

        .item strong, .item small {
          display: block;
          font-size: 10px;
          margin-bottom: 8px;
        }

        .item small {
          color: #777;
        }

        .item > span {
          font-size: 10px;
          white-space: nowrap;
        }

        .total, .grand-total {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          padding: 17px 0;
          border-top: 1px solid #d6d4cb;
          font-size: 10px;
        }

        .shipping-summary {
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding-bottom: 15px;
          font-size: 10px;
        }

        .shipping-summary small {
          color: #777;
          font-size: 10px;
        }

        .delivery-summary {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 14px;
          margin-top: 10px;
          border: 1px solid #d6d4cb;
          background: #f8f7f2;
        }

        .delivery-summary span {
          font-size: 9px;
          letter-spacing: 1px;
        }

        .delivery-summary strong {
          font-size: 13px;
          color: #202f65;
        }

        .delivery-summary small {
          font-size: 10px;
          line-height: 1.5;
        }

        .grand-total {
          font-size: 12px;
          align-items: center;
        }

        .grand-total strong {
          font-size: 19px;
          white-space: nowrap;
        }

        .finish {
          width: 100%;
          padding: 19px 10px;
          background: #202f65;
          color: white;
          border: none;
          font-size: 10px;
          letter-spacing: 1px;
          cursor: pointer;
          margin-top: 15px;
        }

        .finish:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .checkout-warning {
          text-align: center;
          font-size: 10px;
          color: #777;
          line-height: 1.6;
        }

        .back {
          display: block;
          text-align: center;
          font-size: 9px;
          letter-spacing: 1px;
          margin-top: 20px;
          text-decoration: underline;
          color: #202f65;
        }

        .checkout footer {
          text-align: center;
          padding: 50px 0 30px;
          font-size: 9px;
          letter-spacing: 1.5px;
        }

        @media(max-width: 750px) {
          .checkout {
            padding: 0 5%;
          }

          .layout {
            grid-template-columns: 1fr;
            gap: 25px;
          }

          .checkout > h1 {
            margin-top: 40px;
          }

          aside {
            padding: 20px;
          }

          .two {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media(max-width: 380px) {
          .two {
            grid-template-columns: 1fr;
            gap: 0;
          }

          .shipping-option {
            padding: 13px;
          }

          .shipping-value {
            gap: 8px;
          }
        }
      `}</style>
    </>
  );
}