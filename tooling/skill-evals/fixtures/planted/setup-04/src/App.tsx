import { Button } from "@elmeragroup/fuse/button";

export default function App() {
  return (
    <main aria-labelledby="business-title">
      <h1 id="business-title">Energy for your business</h1>
      <div className="business-actions">
        <Button>Get started</Button>
        <Button variant="outline" className="business-learn">Learn more</Button>
      </div>
    </main>
  );
}
