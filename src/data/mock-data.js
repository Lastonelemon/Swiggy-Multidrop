export const restaurants = [
  { id:'mcd', name:"McDonald's", cuisine:'Burgers · American', rating:'4.3', time:'25–30 min', fee:40, image:'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1000&q=85', tag:'Popular near you' },
  { id:'south', name:'The Dosa Corner', cuisine:'South Indian · Breakfast', rating:'4.6', time:'20–25 min', fee:32, image:'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=1000&q=85', tag:'Local favourite' },
  { id:'bowl', name:'Green Bowl Co.', cuisine:'Healthy · Bowls', rating:'4.5', time:'20–30 min', fee:35, image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1000&q=85', tag:'Fresh picks' },
]
export const menu = {
  mcd: [
    { id:'big-mac', name:'Big Mac', detail:'The iconic two-layer burger with special sauce', price:219, image:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=80' },
    { id:'mcspicy', name:'McSpicy Paneer', detail:'Crispy paneer, lettuce and creamy sauce', price:199, image:'https://images.unsplash.com/photo-1553979459-d2229ba7433a?auto=format&fit=crop&w=700&q=80', veg:true },
    { id:'fries', name:'Medium Fries', detail:'Golden, crisp and perfectly salted', price:119, image:'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=80', veg:true },
    { id:'mcflurry', name:'Oreo McFlurry', detail:'Soft serve swirled with Oreo cookie pieces', price:139, image:'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=700&q=80', veg:true },
  ],
  south: [
    { id:'masala-dosa', name:'Masala Dosa', detail:'Crisp dosa with spiced potato and chutneys', price:169, image:'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=700&q=80', veg:true },
    { id:'idli', name:'Idli Sambar', detail:'Soft steamed idlis with hot sambar', price:99, image:'https://images.unsplash.com/photo-1626500155537-93690c24099e?auto=format&fit=crop&w=700&q=80', veg:true },
  ],
  bowl: [
    { id:'buddha', name:'Harvest Buddha Bowl', detail:'Roasted vegetables, greens and grains', price:249, image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80', veg:true },
    { id:'avocado', name:'Avocado Crunch Salad', detail:'Avocado, greens, seeds and citrus', price:279, image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80', veg:true },
  ],
}
export const groups = [
  { id:'g1', name:"McDonald's · Koramangala", area:'0.8 km away', people:2, remaining:178 },
  { id:'g2', name:"McDonald's · 5th Block", area:'1.4 km away', people:3, remaining:246 },
  { id:'g3', name:"McDonald's · Ejipura", area:'1.9 km away', people:1, remaining:94 },
]
