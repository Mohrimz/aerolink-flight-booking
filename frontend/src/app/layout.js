import './globals.css'

export const metadata = {
  title: 'Aerolink',
  description: 'Book your flights with Aerolink',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
