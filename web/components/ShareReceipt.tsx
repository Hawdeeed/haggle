'use client';

// Hands the receipt over as a picture: through the device's share sheet where it takes files, and as a download
// elsewhere. The picture is made in the browser and uploaded nowhere.

import { useState } from 'react';
import type { Player, Receipt } from '../lib/negotiation.ts';
import { drawReceipt, receiptWords, SIZE } from '../lib/receiptImage.ts';

interface ShareReceiptProps {
  receipt: Receipt;
  player: Player;
  seller: string;
}

async function picture({ receipt, player, seller }: ShareReceiptProps): Promise<File> {
  const canvas = Object.assign(document.createElement('canvas'), SIZE);
  const display = getComputedStyle(document.documentElement).getPropertyValue('--display') || 'sans-serif';
  // A canvas draws with a fallback font until the page's own has loaded. Only the first family is loaded: the next is
  // a stand-in made from the device's Arial, and loading it fails where there is none. A picture in another font is
  // better than no picture.
  await document.fonts.load(`700 84px ${display.split(',')[0]}`).catch((error: unknown) => {
    console.warn('The receipt uses a fallback font', error);
  });
  drawReceipt(canvas.getContext('2d')!, receiptWords(receipt, player, seller), receipt.score, display);
  const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  if (!blob) {
    throw new Error('The browser made no picture');
  }
  return new File([blob], 'haggle-receipt.png', { type: 'image/png' });
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  // The browser reads the address after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ShareReceipt(props: ShareReceiptProps) {
  const [failed, setFailed] = useState(false);
  const share = async () => {
    setFailed(false);
    try {
      const file = await picture(props);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download(file);
      }
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error('The receipt could not be shared', error);
        setFailed(true);
      }
    }
  };
  return (
    <div className="share">
      <button type="button" className="secondary" onClick={() => void share()}>Share as a picture</button>
      {failed && <p className="help help-error" role="alert">The picture could not be made. Try again.</p>}
    </div>
  );
}
