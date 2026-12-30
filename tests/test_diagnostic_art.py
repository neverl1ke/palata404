"""Check the real assets selected for rooms, combat and trophy slots."""
import json
from pathlib import Path
import subprocess
import unittest

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]


class DiagnosticArtTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        result = subprocess.check_output(['node', '-e', """
            const f = require('./lower-route.js').floors['8'];
            const places = f.rooms.concat(f.sections.flatMap(s => s.gate || []));
            const {bosses} = require('./lower-catalog.js');
            process.stdout.write(JSON.stringify({places, bosses}));
        """], cwd=ROOT)
        cls.art = json.loads(result)

    def test_pairs_share_a_canvas_and_have_distinct_paintings(self):
        images = set()
        for place in self.art['places']:
            art = place['art']
            self.assertTrue(art['final'])
            sizes = set()
            for mode in ('patient', 'trip'):
                path = ROOT / art[mode]
                self.assertTrue(path.is_relative_to(ROOT / 'assets/lower/floor08'))
                with Image.open(path) as frame:
                    frame.load()
                    sizes.add(frame.size)
                images.add(path.read_bytes())
            self.assertEqual(len(sizes), 1, place['id'])
        self.assertEqual(len(images), 28)

    def test_layered_bosses_preserve_the_approved_pixels(self):
        for boss in self.art['bosses']:
            art = boss['art']
            self.assertFalse(art['temporary'])
            self.assertNotEqual(art['background'], art['trip'])
            with Image.open(ROOT / art['trip']) as ref, Image.open(ROOT / art['sprite']) as sprite:
                alpha = sprite.getchannel('A')
                self.assertEqual(alpha.getextrema(), (0, 255))
                diff = ImageChops.difference(ref.convert('RGB'), sprite.convert('RGB'))
                # Lossless WebP may discard RGB only outside the matte.
                diff.paste((0, 0, 0), mask=alpha.point(lambda a: 255 if a == 0 else 0))
                self.assertIsNone(diff.getbbox(), boss['id'])

    def test_ten_distinct_square_trophies(self):
        paintings = set()
        for boss in self.art['bosses']:
            for item in boss['trophies']:
                self.assertFalse(item['temporary'])
                with Image.open(ROOT / item['image']) as icon:
                    self.assertEqual(icon.width, icon.height)
                    paintings.add(icon.tobytes())
        self.assertEqual(len(paintings), 10)
