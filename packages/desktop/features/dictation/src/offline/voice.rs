//! Acoustic gate shared by live preview and final decoding.
//! A loud recording can be entirely fan noise. Require a changing envelope
//! and several voiced frames within each candidate, not just a high RMS.

use super::SAMPLE_RATE;

const FRAME: usize = SAMPLE_RATE as usize / 50;
const STRIDE: usize = 4;

pub(super) fn contains_voice(mono: &[u8]) -> bool {
    let mut voiced = 0;
    let mut minimum = f32::MAX;
    let mut maximum = 0.0_f32;
    for chunk in mono.chunks_exact(FRAME * 2) {
        let mut reduced = [0.0; FRAME / STRIDE];
        let mut energy = 0.0;
        for (out, block) in reduced.iter_mut().zip(chunk.chunks_exact(STRIDE * 2)) {
            for pair in block.chunks_exact(2) {
                let value = f32::from(i16::from_le_bytes([pair[0], pair[1]]));
                *out += value;
                energy += value * value;
            }
        }
        if energy < 65.0 * 65.0 * FRAME as f32 {
            continue;
        }
        minimum = minimum.min(energy);
        maximum = maximum.max(energy);
        // Downsample to 4 kHz for pitch detection only. A first difference
        // attenuates low-frequency rumble before normalized autocorrelation.
        if voiced < 3 {
            for i in (1..reduced.len()).rev() {
                reduced[i] -= reduced[i - 1];
            }
            if periodic(&reduced[1..]) {
                voiced += 1;
            }
        }
        if voiced >= 3 && maximum > minimum * 2.25 {
            return true;
        }
    }
    false
}

fn periodic(samples: &[f32]) -> bool {
    // 80–400 Hz. Use both energies so a single impact cannot pass by
    // correlating a loud peak with a much quieter echo.
    (10..=50).any(|lag| {
        let mut correlation = 0.0;
        let mut energy = 0.0;
        for (&a, &b) in samples.iter().zip(&samples[lag..]) {
            correlation += a * b;
            energy += a * a + b * b;
        }
        2.0 * correlation > 0.5 * energy
    })
}
