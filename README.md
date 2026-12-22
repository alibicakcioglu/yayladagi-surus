# Yayladağı Sürüş

Yayladağı'nın gerçek sokakları, binaları ve dağlarıyla tarayıcıda oynanan üç boyutlu araba sürme oyunu.

**Bu depo gizli kalmalı.** Oyunda evin ve okulun yeri işaretli.

## Çalıştırma

Dosyaya çift tıklayınca açılmaz, küçük bir yerel sunucu gerekir. Bu klasörde:

```
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç. İlk açılışta internet gerekir (three.js ve yazı tipleri için).

## Tuşlar

| Tuş | Ne yapar |
| --- | --- |
| W A S D ya da oklar | Sürmek, yürümek |
| Boşluk | El freni; yürürken zıplamak, topun yanında şut |
| E | Arabaya binmek, inmek |
| O | Araba kendi kendine sürer |
| M | Büyük harita |
| C | Kamera |
| R | Yola geri koymak |
| H, L, N | Korna, far, radyo |

## Klasörler

- `index.html`: ekran ve menü
- `js/`: oyunun kodu
- `a/`: harita, model ve dokular

## Kaynaklar

- Sokaklar: © OpenStreetMap katkıcıları (ODbL)
- Binalar: OpenStreetMap ve Microsoft Building Footprints (ODbL)
- Uydu renkleri: Sentinel-2 cloudless 2020, EOX IT Services (değiştirilmiş Copernicus Sentinel verisi içerir)
- Yükseklik: Mapzen / AWS Terrain Tiles
- Araba: Car Concept, Unity Fan, Eric Chadwick ve Darmstadt Graphics Group (CC BY 4.0, değiştirildi)
- Yüzeyler ve bitkiler: Poly Haven (CC0)
- İnsanlar ve hayvanlar: Microsoft Rocketbox (MIT)
