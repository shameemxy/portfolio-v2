import { Achievements } from "@/components/achievements/Achievements";
import { Contact } from "@/components/contact";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero/Hero";
import { Keepsake } from "@/components/keepsake";
import { Loader } from "@/components/loader/Loader";
import { Nav } from "@/components/nav/Nav";
import { ProjectDrawer } from "@/components/projects/ProjectDrawer";
import { ProjectList } from "@/components/projects/ProjectList";
import { SmoothScroll } from "@/components/scroll/SmoothScroll";
import { Space } from "@/components/space/Space";
import { Spill } from "@/components/spill/Spill";
import { Terminal, TerminalDialog } from "@/components/terminal";

export default function Home() {
  return (
    <>
      <Loader />
      <Space />
      <SmoothScroll />
      <Nav />
      <main id="main">
        <Hero />
        <section aria-labelledby="work-title">
          <Spill />
          <ProjectList />
        </section>
        <Achievements />
        <Terminal />
        <Keepsake />
        <Contact />
      </main>
      <Footer />
      <TerminalDialog />
      <ProjectDrawer />
    </>
  );
}
