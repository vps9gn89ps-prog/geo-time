import styles from './page.module.css';
import Link from 'next/link';

export default function Home() {
  return (
    <main className={styles.main}>
      <div className={styles.hero}>
        <div className={styles.heroContent}>
          <div className="animate-fade-in">
            <span className={styles.badge}>Next Generation Time Tracking</span>
            <h1 className={styles.title}>
              Seamless Geofenced <br/>
              <span className="text-gradient">Time Management</span>
            </h1>
            <p className={styles.subtitle}>
              Automate your team's clock-ins and clock-outs. Employees simply walk into the geofenced area, and GeoTime does the rest.
            </p>
            <div className={styles.actions}>
              <Link href="/signup" className="btn btn-primary">
                Get Started — 200 SEK/mo
              </Link>
              <Link href="/login" className="btn btn-secondary">
                Employee Login
              </Link>
            </div>
          </div>
        </div>
        
        {/* Decorative Background Elements */}
        <div className={styles.glow1}></div>
        <div className={styles.glow2}></div>
      </div>
      
      <section className={styles.features}>
        <div className={`container ${styles.featuresGrid}`}>
          <div className={`glass-panel ${styles.featureCard}`}>
            <h3>GPS Automation</h3>
            <p>Employees are automatically clocked in when entering the work radius, and clocked out when they leave.</p>
          </div>
          <div className={`glass-panel ${styles.featureCard}`}>
            <h3>Real-time Dashboard</h3>
            <p>Business owners get a birds-eye view of who is currently working and total hours for the week.</p>
          </div>
          <div className={`glass-panel ${styles.featureCard}`}>
            <h3>Earnings Calculator</h3>
            <p>Employees can enter their hourly wage and watch their earnings accumulate in real-time.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
