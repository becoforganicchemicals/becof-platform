import CropButtons from "@/components/CropButtons";

// Homepage: send farmers straight to the programme for their crop.
const ShopByCrop = () => (
  <section className="pb-12 md:pb-16">
    <div className="container">
      <div className="mb-8">
        <p className="eyebrow mb-3">
          Shop by crop
        </p>
        <h2 className="text-3xl md:text-4xl font-bold mb-2">What are you growing?</h2>
        <p className="text-muted-foreground">
          See which products to use, when to apply them, and exactly how much you need for your farm.
        </p>
      </div>
      <CropButtons title={null} />
    </div>
  </section>
);

export default ShopByCrop;
