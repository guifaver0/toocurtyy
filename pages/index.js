import Head from 'next/head';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [activeCategory, setActiveCategory] = useState('t-shirt');

  useEffect(() => {
    async function loadProducts() {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('id', { ascending: true });

      if (error) {
        console.error('Erro ao carregar produtos:', error);
      } else {
        setProducts(data || []);
      }

      setLoadingProducts(false);
    }

    loadProducts();
  }, []);

  const filteredProducts = products.filter(
    (product) => product.category === activeCategory
  );

  return (
    <>
      <Head>
        <title>TOOCURTY — Wear your identity</title>
        <meta name="description" content="Discover the TOOCURTY collection." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="site">
        <div className="announcement">A NEW WAY TO EXPRESS YOURSELF ✦</div>

        <header className="header">
          <a href="#colecao" className="menu">
            MENU
          </a>

          <a href="#" className="logo">
            TOOCURTY
          </a>

          <a href="/carrinho" className="bag">
            BAG (0)
          </a>
        </header>

        <main>
          <section className="hero">
            <div className="hero-content">
              <span className="eyebrow">TOOCURTY — COLLECTION 001</span>

              <h1>
                EVERYDAY,
                <br />
                BUT <span>BETTER.</span>
              </h1>

              <p>
                Everyday pieces.
                <br />
                An entirely different attitude.
              </p>

              <a href="#colecao" className="main-button">
                SHOP THE COLLECTION ↗️
              </a>
            </div>

            <div className="hero-decoration">
              <span className="star star-one">✳️</span>
              <span className="star star-two">✦</span>
              <span className="star star-three">✳️</span>
              <div className="blur-circle"></div>
              <span className="hero-caption">TOO MUCH? NEVER.</span>
            </div>
          </section>

          <section className="intro" id="sobre">
            <span className="eyebrow">WELCOME TO TOOCURTY</span>

            <h2>
              Not just clothes.
              <br />
              <span>A whole attitude.</span>
            </h2>

            <p>
              A wardrobe made for individuality. Minimal pieces, maximum
              expression.
            </p>
          </section>

          <section className="collection" id="colecao">
            <div className="section-heading">
              <div>
                <span className="eyebrow">FIND YOUR NEW FAVORITE</span>
                <h2>THE COLLECTION</h2>
              </div>

              <span className="collection-number">001 / 003</span>
            </div>

            <div className="category-tabs">
              <button
                className={activeCategory === 't-shirt' ? 'active' : ''}
                onClick={() => setActiveCategory('t-shirt')}
              >
                T-SHIRTS
              </button>

              <button
                className={activeCategory === 'baby-tee' ? 'active' : ''}
                onClick={() => setActiveCategory('baby-tee')}
              >
                BABY TEES
              </button>
            </div>

            <div className="products">
              {loadingProducts ? (
                <p>LOADING COLLECTION...</p>
              ) : filteredProducts.length === 0 ? (
                <p>NO PRODUCTS AVAILABLE.</p>
              ) : (
                filteredProducts.map((product, index) => (
                  <a
                    href={'/produto?id=' + product.id}
                    className="product"
                    key={product.id}
                  >
                    <div className="product-image">
                      <img src={product.image_url} alt={product.name} />

                      <span className="product-number">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="product-info">
                      <div>
                        <h3>{product.name}</h3>
                        <p>{product.description}</p>
                      </div>

                      <span>
                        R$ {Number(product.price).toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  </a>
                ))
              )}
            </div>
          </section>

          <section className="closing">
            <span>✳️</span>

            <h2>
              BE YOUR OWN
              <br />
              KIND OF ICON.
            </h2>

            <p>THIS IS TOOCURTY.</p>
          </section>
        </main>

        <footer>
          <a href="#" className="footer-logo">
            TOOCURTY
          </a>

          <span>MADE TO BE DIFFERENT.</span>
          <span>© TOOCURTY 2026</span>
        </footer>
      </div>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        html {
          scroll-behavior: smooth;
        }

        body {
          margin: 0;
          background: #f8f7f2;
          color: #202F65;
          font-family: Arial, Helvetica, sans-serif;
        }

        a {
          color: inherit;
          text-decoration: none;
        }

        .site {
          width: 100%;
          overflow: hidden;
        }

        .announcement {
          background: #202F65;
          color: white;
          text-align: center;
          padding: 11px;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .header {
          height: 85px;
          padding: 0 7%;
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          align-items: center;
          border-bottom: 1px solid #e9e7df;
        }

        .menu {
          justify-self: start;
        }

        .logo {
          justify-self: center;
        }

        .bag {
          justify-self: end;
        }

        .menu,
        .bag {
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 2px;
          color: #202F65;
          text-decoration: none;
        }

        .logo,
        .footer-logo {
          font-size: 22px;
          font-weight: 600;
          letter-spacing: 2px;
          color: #202F65;
          text-decoration: none;
        }

        nav {
          display: flex;
          gap: 38px;
        }

        nav a,
        .bag {
          font-size: 10px;
          letter-spacing: 1.5px;
        }

        .hero {
          min-height: 650px;
          padding: 90px 10%;
          display: flex;
          align-items: center;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background:
            radial-gradient(
              ellipse at 85% 45%,
              rgba(32, 47, 101, 0.10),
              transparent 45%
            ),
            linear-gradient(135deg, #f8f7f2, #eeece4);
        }

        .hero-content {
          position: relative;
          z-index: 2;
        }

        .eyebrow {
          font-size: 9px;
          letter-spacing: 2.5px;
          font-weight: bold;
        }

        .hero h1 {
          font-size: clamp(48px, 7vw, 88px);
          line-height: .98;
          letter-spacing: -5px;
          margin: 27px 0;
          font-weight: 800;
        }

        .hero h1 span {
          color: #202F65;
          font-family: Georgia, serif;
          font-style: italic;
          font-weight: normal;
        }

        .hero-content p {
          font-size: 13px;
          line-height: 1.9;
          color: #666b7b;
          margin-bottom: 30px;
        }

        .main-button {
          display: inline-block;
          background: #202F65;
          color: white;
          padding: 17px 24px;
          font-size: 9px;
          letter-spacing: 1.5px;
          transition: .3s;
        }

        .main-button:hover {
          background: #354a8b;
          transform: translateY(-3px);
        }

        .hero-decoration {
          position: absolute;
          width: 48%;
          height: 100%;
          right: 0;
          top: 0;
          overflow: hidden;
          background:
            radial-gradient(
              ellipse at 65% 45%,
              rgba(32, 47, 101, 0.12),
              transparent 65%
            );
        }

        .blur-circle {
          position: absolute;
          width: 360px;
          height: 360px;
          background: #202F65;
          opacity: .75;
          filter: blur(105px);
          border-radius: 50%;
          right: 12%;
          top: 25%;
        }

        .star {
          position: absolute;
          color: white;
          z-index: 1;
          filter: blur(2px);
        }

        .star-one {
          font-size: 190px;
          right: 20%;
          top: 12%;
          color: #202F65;
          opacity: .75;
          filter: blur(5px);
          transform: rotate(-15deg);
        }

        .star-two {
          font-size: 115px;
          right: 57%;
          top: 53%;
          color: #202F65;
          opacity: .45;
          filter: blur(3px);
          transform: rotate(12deg);
        }

        .star-three {
          font-size: 85px;
          right: 10%;
          bottom: 9%;
          color: #202F65;
          opacity: .55;
          filter: blur(4px);
          transform: rotate(20deg);
        }

        .hero-caption {
          position: absolute;
          right: 8%;
          bottom: 8%;
          font-size: 9px;
          letter-spacing: 3px;
        }

        .intro {
          text-align: center;
          padding: 105px 20px;
        }

        .intro h2 {
          font-family: Georgia, serif;
          font-weight: normal;
          font-size: clamp(35px, 5vw, 58px);
          line-height: 1.2;
          margin: 25px 0;
        }

        .intro h2 span {
          font-style: italic;
          color: #7783a5;
        }

        .intro p {
          font-size: 12px;
          line-height: 1.8;
          color: #777;
        }

        .collection {
          padding: 75px 7%;
          background: #fff;
        }

        .section-heading {
          display: flex;
          justify-content: space-between;
          align-items: end;
          margin-bottom: 35px;
        }

        .section-heading h2 {
          font-size: 27px;
          letter-spacing: -1px;
          margin: 12px 0 0;
        }

        .collection-number {
          font-size: 10px;
          letter-spacing: 2px;
        }

        .category-tabs {
          display: flex;
          gap: 25px;
          margin-bottom: 30px;
          border-bottom: 1px solid #e9e7df;
        }

        .category-tabs button {
          border: none;
          background: transparent;
          padding: 12px 0;
          color: #888;
          font-size: 10px;
          letter-spacing: 1.5px;
          cursor: pointer;
          border-bottom: 2px solid transparent;
        }

        .category-tabs button.active {
          color: #202F65;
          border-bottom-color: #202F65;
          font-weight: bold;
        }

        .products {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 22px;
        }

        .product {
          display: block;
          color: inherit;
          text-decoration: none;
          cursor: pointer;
        }

        .product-image {
          height: 390px;
          background: #f0eee8;
          position: relative;
          overflow: hidden;
        }

        .product-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .5s;
        }

        .product:hover img {
          transform: scale(1.04);
        }

        .product-number {
          position: absolute;
          top: 15px;
          left: 15px;
          background: #f8f7f2;
          padding: 8px;
          font-size: 9px;
        }

        .product-info {
          display: flex;
          justify-content: space-between;
          align-items: start;
          padding-top: 17px;
          gap: 10px;
        }

        .product-info h3 {
          font-size: 11px;
          letter-spacing: 1px;
          margin: 0 0 7px;
        }

        .product-info p {
          font-family: Georgia, serif;
          font-style: italic;
          color: #888;
          font-size: 12px;
          margin: 0;
        }

        .product-info > span {
          font-size: 11px;
          white-space: nowrap;
        }

        .closing {
          padding: 95px 20px;
          text-align: center;
          background: #202F65;
          color: white;
        }

        .closing > span {
          font-size: 30px;
        }

        .closing h2 {
          font-family: Georgia, serif;
          font-size: clamp(38px, 6vw, 70px);
          font-weight: normal;
          line-height: 1.05;
          letter-spacing: -2px;
        }

        .closing p {
          font-size: 9px;
          letter-spacing: 3px;
          margin-top: 30px;
        }

        footer {
          min-height: 100px;
          padding: 25px 7%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        footer span {
          font-size: 8px;
          letter-spacing: 1.5px;
        }

        @media (max-width: 700px) {
          .header {
            height: 70px;
            padding: 0 5%;
          }

          .logo {
            font-size: 19px;
          }

          nav {
            gap: 14px;
          }

          nav a,
          .bag {
            font-size: 8px;
            letter-spacing: 1px;
          }

          .hero {
            min-height: 570px;
            padding: 75px 7%;
            align-items: start;
          }

          .hero h1 {
            font-size: 55px;
            letter-spacing: -3px;
          }

          .hero-decoration {
            width: 100%;
            height: 45%;
            top: auto;
            bottom: 0;
            opacity: .65;
          }

          .intro {
            padding: 75px 20px;
          }

          .collection {
            padding: 65px 5%;
          }

          .products {
            grid-template-columns: repeat(2, 1fr);
            gap: 25px 12px;
          }

          .product-image {
            height: 260px;
          }

          .product-info {
            flex-direction: column;
            gap: 10px;
          }

          footer {
            flex-wrap: wrap;
            justify-content: center;
            text-align: center;
          }
        }
      `}</style>
    </>
  );
}
