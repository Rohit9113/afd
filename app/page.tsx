import AnnouncementBar from "@/components/AnnouncementBar";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Categories from "@/components/Categories";
import LiveProductSection from "@/components/LiveProductSection";
import Tagline from "@/components/Tagline";
import Experience from "@/components/Experience";
import Testimonials from "@/components/Testimonials";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <AnnouncementBar />
      <Header />
      <main>
        <Hero />
        <Categories />
        <LiveProductSection title="Most Loved Picks" href="/collections/best-sellers" />
        <Tagline />
        <Experience />
        <Testimonials />
      </main>
      <Footer />
    </>
  );
}
