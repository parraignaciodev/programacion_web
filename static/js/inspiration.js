(function () {
  document.getElementById('year').textContent = new Date().getFullYear();

  // --- API 1 externa: TheMealDB (no requiere API key) ---
  const mealForm = document.getElementById('mealSearchForm');
  const mealQuery = document.getElementById('mealQuery');
  const mealResults = document.getElementById('mealResults');

  mealForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = (mealQuery.value || '').trim();
    if (!q) return;
    mealResults.innerHTML = '<div class="text-secondary">Buscando…</div>';
    try {
      const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`);
      const data = await res.json();
      const meals = data.meals || [];
      if (!meals.length) {
        mealResults.innerHTML = '<div class="text-secondary">Sin resultados.</div>';
        return;
      }
      mealResults.innerHTML = meals.map(m => `
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card h-100">
            ${m.strMealThumb ? `<img src="${m.strMealThumb}" class="card-img-top" alt="${m.strMeal}">` : ''}
            <div class="card-body d-flex flex-column">
              <h3 class="h6 card-title mb-1">${m.strMeal}</h3>
              <div class="small text-secondary mb-2">
                ${m.strCategory || ''} ${m.strArea ? '· ' + m.strArea : ''}
              </div>
              <a class="btn btn-outline-primary btn-sm mt-auto" href="${m.strSource || '#'}" target="_blank" rel="noopener">
                Ver receta
              </a>
            </div>
          </div>
        </div>
      `).join('');
    } catch (err) {
      console.error(err);
      mealResults.innerHTML = '<div class="text-danger">Error consultando TheMealDB.</div>';
    }
  });

  // --- API 2 externa: TheCocktailDB (no requiere API key) ---
  const drinkForm = document.getElementById('drinkSearchForm');
  const drinkQuery = document.getElementById('drinkQuery');
  const drinkResults = document.getElementById('drinkResults');

  drinkForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = (drinkQuery.value || '').trim();
    if (!q) return;
    drinkResults.innerHTML = '<div class="text-secondary">Buscando…</div>';
    try {
      const res = await fetch(`https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`);
      const data = await res.json();
      const drinks = data.drinks || [];
      if (!drinks.length) {
        drinkResults.innerHTML = '<div class="text-secondary">Sin resultados.</div>';
        return;
      }
      drinkResults.innerHTML = drinks.map(d => `
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card h-100">
            ${d.strDrinkThumb ? `<img src="${d.strDrinkThumb}" class="card-img-top" alt="${d.strDrink}">` : ''}
            <div class="card-body d-flex flex-column">
              <h3 class="h6 card-title mb-1">${d.strDrink}</h3>
              <div class="small text-secondary mb-2">
                ${d.strCategory || ''} ${d.strAlcoholic ? '· ' + d.strAlcoholic : ''}
              </div>
              <a class="btn btn-outline-primary btn-sm mt-auto"
                 href="https://thecocktaildb.com/drink/${d.idDrink}" target="_blank" rel="noopener">
                 Ver detalle
              </a>
            </div>
          </div>
        </div>
      `).join('');
    } catch (err) {
      console.error(err);
      drinkResults.innerHTML = '<div class="text-danger">Error consultando TheCocktailDB.</div>';
    }
  });

  // --- Random Meal (TheMealDB) ---
  async function loadRandomMeal() {
    const box = document.getElementById('randMealBox');
    box.textContent = 'Cargando receta...';
    try {
      const res = await fetch('https://www.themealdb.com/api/json/v1/1/random.php');
      const json = await res.json();
      const meal = json.meals && json.meals[0];
      if (!meal) throw new Error('Sin datos');
      const name = meal.strMeal || 'Receta';
      const area = meal.strArea ? ` (${meal.strArea})` : '';
      const img = meal.strMealThumb ? `<img src="${meal.strMealThumb}" alt="${name}" class="img-fluid rounded mb-2">` : '';
      const source = meal.strSource ? `<a href="${meal.strSource}" target="_blank" rel="noopener">Ver receta original</a>` : '';
      const instr = (meal.strInstructions || '').split('\r\n').filter(Boolean).slice(0, 8).join('<br>');
      box.innerHTML = `
        ${img}
        <strong>${name}${area}</strong><br>
        <span class="text-secondary">Instrucciones (resumen):</span><br>
        ${instr || 'Sin instrucciones'}<br>
        ${source}
      `;
    } catch (e) {
      box.innerHTML = '<span class="text-danger">No se pudo cargar la receta.</span>';
    }
  }
  document.getElementById('reloadRandMeal').addEventListener('click', loadRandomMeal);

  // --- Random Cocktail (TheCocktailDB) ---
  async function loadRandomDrink() {
    const box = document.getElementById('randDrinkBox');
    box.textContent = 'Cargando cóctel...';
    try {
      const res = await fetch('https://www.thecocktaildb.com/api/json/v1/1/random.php');
      const json = await res.json();
      const drink = json.drinks && json.drinks[0];
      if (!drink) throw new Error('Sin datos');

      const name = drink.strDrink || 'Cóctel';
      const cat  = drink.strCategory ? ` (${drink.strCategory})` : '';
      const img  = drink.strDrinkThumb
        ? `<img src="${drink.strDrinkThumb}" alt="${name}" class="img-fluid rounded mb-2">`
        : '';

      
      const sourceLink = drink.strSource
        ? `<a href="${drink.strSource}" target="_blank" rel="noopener">Ver cóctel original</a>`
        : `<a href="https://www.thecocktaildb.com/drink/${drink.idDrink}" target="_blank" rel="noopener">Ver en TheCocktailDB</a>`;

      const instr = (drink.strInstructions || '')
        .split('\r\n').filter(Boolean).slice(0, 6).join('<br>');

      box.innerHTML = `
        ${img}
        <strong>${name}${cat}</strong><br>
        <span class="text-secondary">Instrucciones:</span><br>
        ${instr || 'Sin instrucciones'}<br>
        ${sourceLink}
      `;
    } catch (e) {
      box.innerHTML = '<span class="text-danger">No se pudo cargar el cóctel.</span>';
    }
  }
  document.getElementById('reloadRandDrink').addEventListener('click', loadRandomDrink);

  // --- Carga inicial ---
  loadRandomMeal();
  loadRandomDrink();

})();
