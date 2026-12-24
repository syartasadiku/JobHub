import React, { useState } from 'react';

const InsertExplorer = () => {
  const [name, setName] = useState('');
  const [nationality, setNationality] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const explorerData = {
      Name: name,
      Nationality: nationality
    };

    try {
      const response = await fetch('http://localhost:5000/api/explorers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(explorerData)
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const result = await response.json();
      console.log('Explorer added successfully:', result);
    } catch (error) {
      console.error('There was a problem with the fetch operation:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label>
          Name:
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
      </div>
      <div>
        <label>
          Nationality:
          <input type="text" value={nationality} onChange={(e) => setNationality(e.target.value)} required />
        </label>
      </div>
      <button type="submit">Insert Explorer</button>
    </form>
  );
};

export default InsertExplorer;
