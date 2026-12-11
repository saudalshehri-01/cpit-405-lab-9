import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, Route, Routes, useParams } from 'react-router-dom';

async function getRecipeData(path, key, params = {}, signal) {
  const url = new URL('https://api.spoonacular.com/recipes/' + path);
  url.search = new URLSearchParams({ ...params, apiKey: key });
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Spoonacular returned HTTP ' + response.status + '. Check your API key and quota.');
  return response.json();
}

function Search({ apiKey }) {
  const [query, setQuery] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(event) {
    event.preventDefault();
    if (!apiKey || !query.trim()) return;
    setBusy(true);
    setRecipes([]);
    setMessage('Searching…');
    try {
      const data = await getRecipeData('complexSearch', apiKey, { query: query.trim(), number: 9 });
      setRecipes(data.results);
      setMessage(data.results.length ? '' : 'No recipes found.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form onSubmit={search}>
      <label htmlFor="query">Search recipes</label>
      <input id="query" type="search" required value={query} onChange={event => setQuery(event.target.value)} />
      <button disabled={busy || !apiKey}>Search</button>
    </form>
    <p role="status">{message}</p>
    <div className="grid">
      {recipes.map(recipe => (
        <article key={recipe.id}>
          {recipe.image && <img src={recipe.image} alt={recipe.title} />}
          <Link to={'/recipe/' + recipe.id}>{recipe.title}</Link>
        </article>
      ))}
    </div>
  </>;
}

function Details({ apiKey }) {
  const { id } = useParams();
  const [recipe, setRecipe] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setRecipe(null);
    if (!apiKey) {
      setMessage('Enter your Spoonacular API key to load this recipe.');
      return;
    }
    const controller = new AbortController();
    setMessage('Loading recipe…');
    getRecipeData(encodeURIComponent(id) + '/information', apiKey, {}, controller.signal)
      .then(data => {
        setRecipe(data);
        setMessage('');
      })
      .catch(error => {
        if (error.name !== 'AbortError') setMessage(error.message);
      });
    return () => controller.abort();
  }, [id, apiKey]);

  if (!recipe) return <p role="status">{message}</p>;

  const steps = (recipe.analyzedInstructions || []).flatMap(group => group.steps);
  const instructions = new DOMParser().parseFromString(recipe.instructions || '', 'text/html').body.textContent;

  return <article>
    <h2>{recipe.title}</h2>
    {recipe.image && <img src={recipe.image} alt={recipe.title} />}
    <h3>Ingredients</h3>
    <ul>{recipe.extendedIngredients.map((item, index) => <li key={index}>{item.original}</li>)}</ul>
    <h3>Instructions</h3>
    {steps.length
      ? <ol>{steps.map((step, index) => <li key={index}>{step.step}</li>)}</ol>
      : <p>{instructions || 'No instructions available.'}</p>}
    {recipe.sourceUrl && <p><a href={recipe.sourceUrl}>Original recipe</a></p>}
  </article>;
}

function App() {
  const [apiKey, setApiKey] = useState('');
  return <main>
    <h1>Recipe Finder</h1>
    <nav><Link to="/">Search</Link></nav>
    <form onSubmit={event => {
      event.preventDefault();
      setApiKey(event.currentTarget.elements.key.value.trim());
    }}>
      <label htmlFor="key">Spoonacular API key</label>
      <input id="key" name="key" type="password" autoComplete="off" required />
      <button>Use key</button>
    </form>
    <Routes>
      <Route path="/" element={<Search apiKey={apiKey} />} />
      <Route path="/recipe/:id" element={<Details apiKey={apiKey} />} />
    </Routes>
  </main>;
}

createRoot(document.getElementById('root')).render(<HashRouter><App /></HashRouter>);
